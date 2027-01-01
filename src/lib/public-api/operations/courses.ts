import { z } from "zod";

import type { PrerequisiteGroup } from "@/lib/courseReq";
import {
  getCourseStats,
  getEquivalentsWithNames,
  getPrerequisitesWithNamesFromStructure,
  getUnlocksWithNames,
} from "@/lib/courses";
import { applyCourseScoreFilters } from "@/lib/courseScoreFilters";
import { getCourseStaticData } from "@/lib/coursesStaticData";
import { loadCatalog } from "@/lib/public-api/data";
import {
  normalizeText,
  PublicApiError,
  ratingsSchema,
  semesterSchema,
  sigleSchema,
  summarizeRatings,
} from "@/lib/public-api/helpers";
import { defineOperation } from "@/lib/public-api/operation";
import { BASE_URL } from "@/lib/routes";
import type { RestrictionGroup } from "@/types/coursesUnified";
import type { CourseScore } from "@/types/types";

const FILTER_FIELDS = {
  school: (course: CourseScore) => [course.school],
  campus: (course: CourseScore) => course.campus,
  area: (course: CourseScore) => course.area,
  format: (course: CourseScore) => course.format,
  category: (course: CourseScore) => course.categories,
};
type FilterField = keyof typeof FILTER_FIELDS;
const FILTER_NAMES = Object.keys(FILTER_FIELDS) as FilterField[];

export const reviewCount = (course: CourseScore) =>
  course.likes + course.superlikes + course.dislikes;
const positivity = (course: CourseScore) =>
  (course.likes + 2 * course.superlikes) / (reviewCount(course) + course.superlikes);

const COMPARATORS = {
  most_reviewed: () => 0,
  best_rated: (a, b) => positivity(b) - positivity(a),
  worst_rated: (a, b) => positivity(a) - positivity(b),
  least_hours: (a, b) => a.avg_weekly_hours - b.avg_weekly_hours,
  most_hours: (a, b) => b.avg_weekly_hours - a.avg_weekly_hours,
} satisfies Record<string, (a: CourseScore, b: CourseScore) => number>;

export function sortCourses(courses: CourseScore[], sort: keyof typeof COMPARATORS) {
  return [...courses].sort((a, b) => {
    const [countA, countB] = [reviewCount(a), reviewCount(b)];
    // Los cursos sin reseñas siempre van al final
    if (!countA || !countB) return countB - countA;
    return COMPARATORS[sort](a, b) || countB - countA;
  });
}

function filterByField(
  courses: CourseScore[],
  field: FilterField,
  value: string,
  all: CourseScore[]
) {
  const wanted = normalizeText(value);
  const matches = (course: CourseScore) =>
    FILTER_FIELDS[field](course).some((item) => normalizeText(item) === wanted);

  if (!all.some(matches)) {
    throw new PublicApiError(
      "invalid_request",
      `No course has ${field} "${value}".`,
      "Call list_filter_values to see the exact values."
    );
  }
  return courses.filter(matches);
}

export const searchCourses = defineOperation({
  name: "search_courses",
  path: "/courses",
  tag: "Cursos",
  title: "Search courses",
  description:
    'Search UC Chile courses ("ramos") by name or code ("sigla"), with filters. Names are in Spanish, so search in Spanish. Ratings come from student reviews; courses with few reviews are weak evidence, so use min_reviews when ranking by rating.',
  summary: "Buscar cursos",
  docs: "Busca por nombre o sigla y combina los filtros que quieras. No importan las tildes ni las mayúsculas, y tolera errores de tipeo. El resumen de reseñas se actualiza cada 8 horas.",
  params: {
    query: "Nombre o sigla del curso",
    school: "Facultad o escuela",
    campus: "Campus donde se dicta",
    area: "Área de formación general",
    format: "Formato, como Presencial",
    category: "Categoría del curso",
    general_education_only: "Solo cursos de formación general",
    last_semester: "Solo cursos dictados por última vez en ese semestre (YYYY-N)",
    credits: "Cantidad exacta de créditos",
    english_only: "Solo cursos con secciones en inglés",
    droppable_only: "Solo cursos con secciones que se pueden retirar",
    min_reviews: "Cantidad mínima de reseñas",
    sort: "Orden: relevance, most_reviewed (más reseñados), best_rated (mejor evaluados), worst_rated (peor evaluados), least_hours (menos horas) o most_hours (más horas)",
    limit: "Cuántos cursos traer",
    offset: "Cuántos cursos saltarse",
  },
  example: "/courses?query=programacion&limit=3",
  input: z.object({
    query: z
      .string()
      .trim()
      .max(100)
      .optional()
      .describe("Course name or code. Typos and missing accents are fine."),
    school: z.string().optional().describe('Faculty or school, e.g. "Ingenieria"'),
    campus: z.string().optional().describe('e.g. "San Joaquín"'),
    area: z.string().optional().describe('General education area, e.g. "Artes"'),
    format: z.string().optional().describe('e.g. "Presencial"'),
    category: z.string().optional(),
    general_education_only: z
      .boolean()
      .default(false)
      .describe('Only courses in any "Formación General" area'),
    last_semester: semesterSchema
      .optional()
      .describe('Only courses last offered in this semester ("YYYY-N")'),
    credits: z.int().min(0).optional(),
    english_only: z.boolean().default(false),
    droppable_only: z
      .boolean()
      .default(false)
      .describe('Only courses with sections that can be dropped ("retirables")'),
    min_reviews: z.int().min(0).default(0),
    sort: z
      .enum([
        "relevance",
        "most_reviewed",
        "best_rated",
        "worst_rated",
        "least_hours",
        "most_hours",
      ])
      .default("relevance")
      .describe("Without a query, relevance is the ranking used on the site"),
    limit: z.int().min(1).max(25).default(10),
    offset: z.int().min(0).default(0),
  }),
  output: z.object({
    total: z.int().meta({ description: "Total de cursos encontrados" }),
    next_offset: z
      .int()
      .nullable()
      .meta({ description: "Offset de la página siguiente, o null si no hay más" }),
    courses: z.array(
      z.object({
        sigle: z.string(),
        name: z.string(),
        credits: z.number(),
        school: z.string(),
        campus: z.array(z.string()),
        area: z.array(z.string()),
        last_semester: z.string(),
        ratings: ratingsSchema,
        url: z.string(),
      })
    ),
  }),
  run: async (input) => {
    const catalog = await loadCatalog();
    let courses = catalog.courses;

    if (input.query) {
      courses = catalog.fuse.search(input.query).map(({ item }) => item);
      // Una sigla exacta (o su prefijo) va antes que los parecidos
      const prefix = input.query.toUpperCase().replace(/\s/g, "");
      courses = [
        ...courses.filter(({ sigle }) => sigle.startsWith(prefix)),
        ...courses.filter(({ sigle }) => !sigle.startsWith(prefix)),
      ];
    }

    courses = applyCourseScoreFilters(courses, {
      selectedArea: input.general_education_only ? "formacion-general" : "all",
      selectedSchool: "all",
      selectedCampus: "all",
      selectedFormat: "all",
      selectedCategory: "all",
      selectedSemester: input.last_semester ?? "all",
      showRetirableOnly: input.droppable_only,
      showEnglishOnly: input.english_only,
    });

    for (const field of FILTER_NAMES) {
      const value = input[field];
      if (value) courses = filterByField(courses, field, value, catalog.courses);
    }
    if (input.credits !== undefined) {
      courses = courses.filter(({ credits }) => credits === input.credits);
    }
    if (input.min_reviews > 0) {
      courses = courses.filter((course) => reviewCount(course) >= input.min_reviews);
    }
    if (input.sort !== "relevance") courses = sortCourses(courses, input.sort);

    const page = courses.slice(input.offset, input.offset + input.limit);
    const nextOffset = input.offset + page.length;

    return {
      total: courses.length,
      next_offset: page.length > 0 && nextOffset < courses.length ? nextOffset : null,
      courses: page.map((course) => ({
        sigle: course.sigle,
        name: course.name,
        credits: course.credits,
        school: course.school,
        campus: course.campus,
        area: course.area,
        last_semester: course.last_semester,
        ratings: summarizeRatings(course),
        url: `${BASE_URL}/${course.sigle}`,
      })),
    };
  },
});

export const listFilterValues = defineOperation({
  name: "list_filter_values",
  path: "/filters/{filter}",
  tag: "Cursos",
  title: "List search filter values",
  description:
    "List the values search_courses accepts for a filter. Some are abbreviated in the source data.",
  summary: "Listar los valores de un filtro",
  docs: "Lista los valores que acepta cada filtro de la búsqueda y cuántos cursos tiene cada uno. Algunos vienen abreviados desde los datos originales.",
  params: { filter: "Filtro que quieres consultar" },
  example: "/filters/area",
  input: z.object({ filter: z.enum(["school", "campus", "area", "format", "category"]) }),
  output: z.object({
    filter: z.string(),
    values: z.array(z.object({ value: z.string(), courses: z.int() })),
  }),
  run: async ({ filter }) => {
    const { courses } = await loadCatalog();
    const values = new Map<string, { value: string; courses: number }>();

    for (const course of courses) {
      for (const value of FILTER_FIELDS[filter](course)) {
        const key = normalizeText(value);
        if (!key) continue;
        const entry = values.get(key);
        if (entry) entry.courses++;
        else values.set(key, { value, courses: 1 });
      }
    }

    return { filter, values: [...values.values()].sort((a, b) => b.courses - a.courses) };
  },
});

export const prerequisiteGroupSchema = z.object({
  type: z.enum(["AND", "OR"]),
  courses: z.array(
    z.object({
      sigle: z.string(),
      name: z.string().nullable(),
      is_corequisite: z.boolean().meta({ description: "true si se puede tomar en paralelo" }),
    })
  ),
  get groups() {
    return z.array(prerequisiteGroupSchema);
  },
});

export const restrictionGroupSchema = z.object({
  type: z.enum(["AND", "OR"]),
  restrictions: z.array(z.object({ type: z.string(), operator: z.string(), value: z.string() })),
  get groups() {
    return z.array(restrictionGroupSchema);
  },
});

const formatPrerequisites = (
  group: PrerequisiteGroup
): z.input<typeof prerequisiteGroupSchema> => ({
  type: group.type,
  courses: (group.courses ?? []).map(({ sigle, name, isCoreq }) => ({
    sigle,
    name: name || null,
    is_corequisite: isCoreq,
  })),
  groups: (group.groups ?? []).map(formatPrerequisites),
});

const formatRestrictions = (group: RestrictionGroup): z.input<typeof restrictionGroupSchema> => ({
  type: group.type,
  restrictions: (group.restrictions ?? []).map(({ type, operator, value }) => ({
    type,
    operator,
    value,
  })),
  groups: (group.groups ?? []).map(formatRestrictions),
});

const courseRefSchema = z.object({ sigle: z.string(), name: z.string().nullable() });
const formatRefs = (refs: { sigle: string; name?: string }[]) =>
  refs.map(({ sigle, name }) => ({ sigle, name: name || null }));

export const getCourse = defineOperation({
  name: "get_course",
  path: "/courses/{sigle}",
  tag: "Cursos",
  title: "Get course details",
  description:
    "Get one course's details: credits, campus, prerequisites, corequisites, enrollment restrictions, equivalent courses, the courses it unlocks, and a summary of student ratings.",
  summary: "Obtener el detalle de un curso",
  docs: "Entrega los créditos, requisitos, restricciones, equivalencias, los cursos que desbloquea y un resumen de sus reseñas. Los requisitos vienen en grupos anidados: con AND se necesitan todos y con OR basta uno.",
  params: { sigle: "Sigla del curso" },
  example: "/courses/IIC2233",
  input: z.object({ sigle: sigleSchema }),
  output: z.object({
    sigle: z.string(),
    name: z.string(),
    credits: z.number(),
    school: z.string(),
    campus: z.array(z.string()),
    format: z.array(z.string()),
    area: z.array(z.string()),
    categories: z.array(z.string()),
    last_semester: z.string(),
    semesters_offered: z.array(z.string()),
    prerequisites: prerequisiteGroupSchema.nullable(),
    restrictions: restrictionGroupSchema.nullable(),
    prerequisites_restrictions_connector: z.string().nullable().meta({
      description: "Si hay requisitos y restricciones: AND exige ambos y OR, solo uno",
    }),
    equivalents: z.array(courseRefSchema),
    unlocks: z.object({
      as_prerequisite: z.array(courseRefSchema),
      as_corequisite: z.array(courseRefSchema),
    }),
    ratings: ratingsSchema,
    url: z.string(),
  }),
  run: async ({ sigle }) => {
    const [course, stats] = await Promise.all([getCourseStaticData(sigle), getCourseStats(sigle)]);

    if (!course) {
      // getCourseStaticData también devuelve null si falla la descarga; si el
      // curso está en el catálogo, no se puede decir que no existe.
      const { bySigle } = await loadCatalog();
      if (bySigle.has(sigle)) throw new Error(`Static data unavailable for ${sigle}`);
      throw new PublicApiError(
        "not_found",
        `Course ${sigle} not found.`,
        "Use search_courses to find it."
      );
    }

    const meta = course.parsed_meta_data;
    const [prerequisites, equivalents, unlocks] = await Promise.all([
      getPrerequisitesWithNamesFromStructure(meta.prerequisites as never),
      getEquivalentsWithNames(meta.equivalences),
      getUnlocksWithNames(meta.unlocks),
    ]);

    return {
      sigle: course.sigle,
      name: course.name,
      credits: course.credits,
      school: course.school,
      campus: course.campus,
      format: course.format,
      area: course.area,
      categories: course.categories,
      last_semester: course.last_semester,
      semesters_offered: course.semesters,
      prerequisites: prerequisites.structure ? formatPrerequisites(prerequisites.structure) : null,
      restrictions: meta.restrictions ? formatRestrictions(meta.restrictions) : null,
      prerequisites_restrictions_connector: meta.connector ?? null,
      equivalents: formatRefs(equivalents.structure?.courses ?? []),
      unlocks: {
        as_prerequisite: formatRefs(unlocks.as_prerequisite),
        as_corequisite: formatRefs(unlocks.as_corequisite),
      },
      ratings: summarizeRatings(stats),
      url: `${BASE_URL}/${course.sigle}`,
    };
  },
});
