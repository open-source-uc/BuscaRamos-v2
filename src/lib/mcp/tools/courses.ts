import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  getCourseStats,
  getEquivalentsWithNames,
  getPrerequisitesWithNamesFromStructure,
  getUnlocksWithNames,
} from "@/lib/courses";
import { applyCourseScoreFilters } from "@/lib/courseScoreFilters";
import type { PrerequisiteGroup } from "@/lib/courseReq";
import { getCourseStaticData } from "@/lib/coursesStaticData";
import { loadCatalog } from "@/lib/mcp/data";
import {
  normalizeText,
  READ_ONLY,
  runTool,
  semesterSchema,
  sigleSchema,
  summarizeStats,
  ToolInputError,
} from "@/lib/mcp/helpers";
import { BASE_URL } from "@/lib/routes";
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

const reviewCount = (course: CourseScore) => course.likes + course.superlikes + course.dislikes;
const positivity = (course: CourseScore) =>
  (course.likes + 2 * course.superlikes) / (reviewCount(course) + course.superlikes);

function sortCourses(courses: CourseScore[], sort: "most_reviewed" | "best_rated" | "least_hours") {
  // Los cursos sin reseñas siempre van al final
  return [...courses].sort((a, b) => {
    const [countA, countB] = [reviewCount(a), reviewCount(b)];
    if (sort === "most_reviewed" || !countA || !countB) return countB - countA;
    const diff =
      sort === "best_rated"
        ? positivity(b) - positivity(a)
        : a.avg_weekly_hours - b.avg_weekly_hours;
    return diff || countB - countA;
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
    throw new ToolInputError(
      `No course has ${field} "${value}". Call list_filter_values to see the exact values.`
    );
  }
  return courses.filter(matches);
}

type PublicPrerequisites = {
  type: "AND" | "OR";
  courses: { sigle: string; name?: string; is_corequisite: boolean }[];
  groups: PublicPrerequisites[];
};

const formatPrerequisites = (group: PrerequisiteGroup): PublicPrerequisites => ({
  type: group.type,
  courses: (group.courses ?? []).map(({ sigle, name, isCoreq }) => ({
    sigle,
    name: name || undefined,
    is_corequisite: isCoreq,
  })),
  groups: (group.groups ?? []).map(formatPrerequisites),
});

export function registerCourseTools(server: McpServer) {
  server.registerTool(
    "search_courses",
    {
      title: "Search courses",
      description:
        'Search UC Chile courses ("ramos") by name or code ("sigla"), with filters. Names are in Spanish, so search in Spanish. Ratings come from student reviews; courses with few reviews are weak evidence, so use min_reviews when ranking by rating.',
      annotations: READ_ONLY,
      inputSchema: z.object({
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
        credits: z.number().int().min(0).optional(),
        english_only: z.boolean().default(false),
        droppable_only: z
          .boolean()
          .default(false)
          .describe('Only courses with sections that can be dropped ("retirables")'),
        min_reviews: z.number().int().min(0).default(0),
        sort: z
          .enum(["relevance", "most_reviewed", "best_rated", "least_hours"])
          .default("relevance")
          .describe("Without a query, relevance is the ranking used on the site"),
        limit: z.number().int().min(1).max(25).default(10),
        offset: z.number().int().min(0).default(0),
      }),
    },
    (input) =>
      runTool(async () => {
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
          next_offset: nextOffset < courses.length && page.length > 0 ? nextOffset : null,
          courses: page.map((course) => ({
            sigle: course.sigle,
            name: course.name,
            credits: course.credits,
            school: course.school,
            campus: course.campus,
            area: course.area,
            last_semester: course.last_semester,
            ...summarizeStats(course),
            url: `${BASE_URL}/${course.sigle}`,
          })),
        };
      })
  );

  server.registerTool(
    "list_filter_values",
    {
      title: "List search filter values",
      description:
        "List the values search_courses accepts for a filter. Some are abbreviated in the source data.",
      annotations: READ_ONLY,
      inputSchema: z.object({
        filter: z.enum(["school", "campus", "area", "format", "category"]),
      }),
    },
    ({ filter }) =>
      runTool(async () => {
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
      })
  );

  server.registerTool(
    "get_course",
    {
      title: "Get course details",
      description:
        "Get one course's details: credits, campus, prerequisites, corequisites, enrollment restrictions, equivalent courses, the courses it unlocks, and a summary of student ratings.",
      annotations: READ_ONLY,
      inputSchema: z.object({ sigle: sigleSchema }),
    },
    ({ sigle }) =>
      runTool(async () => {
        const [course, stats] = await Promise.all([
          getCourseStaticData(sigle),
          getCourseStats(sigle),
        ]);

        if (!course) {
          // getCourseStaticData también devuelve null si falla la descarga; si
          // el curso está en el catálogo, no se puede decir que no existe.
          const { bySigle } = await loadCatalog();
          if (bySigle.has(sigle)) throw new Error(`Static data unavailable for ${sigle}`);
          throw new ToolInputError(`Course ${sigle} not found. Use search_courses to find it.`);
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
          prerequisites: prerequisites.structure
            ? formatPrerequisites(prerequisites.structure)
            : null,
          restrictions: meta.restrictions ?? null,
          prerequisites_restrictions_connector: meta.connector ?? null,
          equivalents: equivalents.structure?.courses ?? [],
          unlocks,
          student_ratings: summarizeStats(stats),
          url: `${BASE_URL}/${course.sigle}`,
        };
      })
  );
}
