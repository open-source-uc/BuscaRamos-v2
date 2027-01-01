import { z } from "zod";

import { loadCatalog, loadSemesterSections } from "@/lib/public-api/data";
import { PublicApiError, semesterSchema, sigleSchema } from "@/lib/public-api/helpers";
import { defineOperation } from "@/lib/public-api/operation";
import {
  findIncompatiblePairs,
  findScheduleCombinations,
  groupSectionsByBlocks,
} from "@/lib/scheduleBuilder";
import { BLOCK_MAP, TIME_RANGES } from "@/lib/scheduleMatrixConstants";
import type { CourseSection } from "@/types/types";

const DAY_NAMES: Record<string, string> = {
  L: "Lunes",
  M: "Martes",
  W: "Miércoles",
  J: "Jueves",
  V: "Viernes",
  S: "Sábado",
};

export const SEATS_NOTE =
  "Available seats are not included: send students to https://buscacursos.uc.cl to check them before enrolling.";

const moduleShape = {
  block: z.string().meta({ description: "Código del módulo, como l1 (lunes a las 08:20)" }),
  day: z.string().nullable(),
  start: z.string().nullable(),
  end: z.string().nullable(),
  type: z.string().meta({ description: "Tipo de clase, como CLAS, AYU, LAB o TAL" }),
};
const moduleSchema = z.object(moduleShape);
export const moduleWithRoomSchema = z.object({ ...moduleShape, room: z.string() });

export const formatSchedule = (schedule: CourseSection["schedule"]) =>
  Object.entries(schedule)
    .sort(([a], [b]) => "lmwjvs".indexOf(a[0]) - "lmwjvs".indexOf(b[0]) || a.localeCompare(b))
    .map(([block, [type, room]]) => {
      const info = BLOCK_MAP[block];
      return {
        block,
        day: info ? DAY_NAMES[info.dia] : null,
        start: info?.hora ?? null,
        end: info ? TIME_RANGES[info.hora as keyof typeof TIME_RANGES] : null,
        type,
        room,
      };
    });

export async function resolveSemester(requested: string | undefined) {
  const semester = requested ?? (await loadCatalog()).latestSemester;
  const sections = await loadSemesterSections(semester);
  if (!sections) {
    const { latestSemester } = await loadCatalog();
    throw new PublicApiError(
      "not_found",
      `There is no schedule data for ${semester}. The latest semester with data is ${latestSemester}.`
    );
  }
  return { semester, sections };
}

export const optionalSemester = semesterSchema
  .optional()
  .describe(
    '"YYYY-N". Defaults to the latest semester with data, which may not be the current one.'
  );
export const SEMESTER_DOCS =
  "Semestre como YYYY-N, donde 3 es el TAV. Si no lo mandas, se usa el último con datos.";

export const sectionRefSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^\w+:\d+$/, 'Use "SIGLA:SECTION", e.g. "IIC2133:1"');

export const avoidSchema = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[lmwjvs][1-9]?$/, 'Use a day ("v") or a day and module ("l1")')
  )
  .max(54)
  .default([])
  .describe(
    'Times to keep free. Days: l=Mon, m=Tue, w=Wed, j=Thu, v=Fri, s=Sat. Modules start at 1=08:20, 2=09:40, 3=11:00, 4=12:20, 5=14:50, 6=16:10, 7=17:30, 8=18:50, 9=20:10. "v" is all Friday; "l1" is Monday 08:20.'
  );
export const AVOID_DOCS =
  "Días o módulos que quieres dejar libres, separados por comas. Por ejemplo, v es todo el viernes y l1 es el lunes a las 08:20. Los días son l, m, w, j, v y s.";

export const isBlockAvoided = (block: string, avoid: string[]) =>
  avoid.includes(block) || avoid.includes(block[0]);

export const getCourseSections = defineOperation({
  name: "get_course_sections",
  path: "/courses/{sigle}/sections",
  tag: "Horarios",
  title: "Get course sections",
  description: `Get a course's sections in a semester: NRC (enrollment number), class times, rooms, campus and total quota. Common class types: CLAS = lecture, AYU = teaching assistant session, LAB = lab, TAL = workshop. ${SEATS_NOTE}`,
  summary: "Obtener las secciones de un curso",
  docs: "Entrega el NRC, los horarios, las salas y el campus de cada sección. total_quota es la cantidad total de vacantes, no las que quedan disponibles.",
  params: { sigle: "Sigla del curso", semester: SEMESTER_DOCS },
  example: "/courses/IIC2233/sections",
  input: z.object({ sigle: sigleSchema, semester: optionalSemester }),
  output: z.object({
    sigle: z.string(),
    name: z.string().nullable(),
    semester: z.string(),
    sections: z.array(
      z.object({
        section: z.string(),
        nrc: z.string().nullable(),
        campus: z.string().nullable(),
        format: z.string().nullable(),
        in_english: z.boolean().nullable(),
        droppable: z.boolean().nullable().meta({ description: "Si se puede retirar" }),
        total_quota: z.number().nullable(),
        schedule: z.array(moduleWithRoomSchema),
      })
    ),
  }),
  run: async (input) => {
    const { semester, sections } = await resolveSemester(input.semester);
    const course = sections[input.sigle];
    if (!course || Object.keys(course).length === 0) {
      throw new PublicApiError(
        "not_found",
        `${input.sigle} has no sections in ${semester}.`,
        "Use get_course to see when it was offered."
      );
    }

    return {
      sigle: input.sigle,
      name: Object.values(course)[0].name ?? null,
      semester,
      sections: Object.entries(course).map(([id, section]) => ({
        section: id,
        nrc: section.nrc ?? null,
        campus: section.campus ?? null,
        format: section.format ?? null,
        in_english: section.is_english ?? null,
        droppable: section.is_removable ?? null,
        total_quota: section.total_quota ?? null,
        schedule: formatSchedule(section.schedule),
      })),
    };
  },
});

export const buildSchedule = defineOperation({
  name: "build_schedule",
  path: "/schedules",
  tag: "Horarios",
  title: "Build a schedule",
  description: `Find section combinations without time clashes for up to 8 courses in one semester. Any overlap counts as a clash, including teaching assistant sessions. Does not check prerequisites, exam dates or travel time between campuses. If search_incomplete is true, pin a section or remove a course to narrow the search. If has_sections_without_times is true, some options may still clash. ${SEATS_NOTE}`,
  summary: "Armar un horario sin topes",
  docs: "Busca combinaciones de secciones sin topes para hasta 8 cursos. Las ayudantías también cuentan como tope. No revisa requisitos, fechas de pruebas ni el tiempo de viaje entre campus.",
  params: {
    sigles: "Siglas separadas por comas, hasta 8",
    semester: SEMESTER_DOCS,
    avoid: AVOID_DOCS,
    pinned_sections: "Secciones que quieres sí o sí, como IIC2133:1, separadas por comas",
    limit: "Cuántas combinaciones traer",
  },
  example: "/schedules?sigles=IIC2133,IIC2413,MAT1620&limit=2",
  input: z.object({
    sigles: z.array(sigleSchema).min(1).max(8),
    semester: optionalSemester,
    avoid: avoidSchema,
    pinned_sections: z
      .array(sectionRefSchema)
      .max(8)
      .default([])
      .describe('Force a section for a course, as "SIGLA:SECTION", e.g. "IIC2133:1"'),
    limit: z.int().min(1).max(10).default(5),
  }),
  output: z.object({
    semester: z.string(),
    combinations: z.array(
      z.array(
        z.object({
          sigle: z.string(),
          name: z.string().nullable(),
          interchangeable_sections: z
            .array(
              z.object({
                section: z.string(),
                nrc: z.string().nullable(),
                campus: z.string().nullable(),
              })
            )
            .meta({ description: "Secciones con el mismo horario: cualquiera sirve" }),
          schedule: z.array(moduleSchema),
        })
      )
    ),
    courses_without_allowed_sections: z
      .array(z.string())
      .meta({ description: "Cursos cuyas secciones ocupan siempre algo de avoid" }),
    courses_that_always_clash: z
      .array(z.array(z.string()))
      .meta({ description: "Pares de cursos que topan en todas sus secciones" }),
    has_sections_without_times: z
      .boolean()
      .meta({ description: "true si hay secciones sin horario publicado, que podrían topar" }),
    search_incomplete: z
      .boolean()
      .meta({ description: "true si eran demasiadas combinaciones para revisarlas todas" }),
  }),
  run: async (input) => {
    const { semester, sections } = await resolveSemester(input.semester);
    const sigles = [...new Set(input.sigles)];

    const missing = sigles.filter((sigle) => !Object.keys(sections[sigle] ?? {}).length);
    if (missing.length > 0) {
      throw new PublicApiError(
        "not_found",
        `No sections in ${semester} for: ${missing.join(", ")}.`,
        "Use get_course to see when they were offered."
      );
    }

    const pinned = new Map(
      input.pinned_sections.map((pin) => pin.split(":") as [sigle: string, section: string])
    );
    for (const [sigle, section] of pinned) {
      if (!sigles.includes(sigle)) {
        throw new PublicApiError("invalid_request", `${sigle} is pinned but is not in sigles.`);
      }
      if (!sections[sigle][section]) {
        throw new PublicApiError(
          "not_found",
          `${sigle} has no section ${section} in ${semester}. Available: ${Object.keys(sections[sigle]).join(", ")}.`
        );
      }
    }

    const courses = sigles.map((sigle) =>
      groupSectionsByBlocks(
        sigle,
        Object.entries(sections[sigle])
          .filter(([id]) => !pinned.has(sigle) || pinned.get(sigle) === id)
          .map(([id, section]) => ({ id, blocks: Object.keys(section.schedule) }))
          .filter(({ blocks }) => !blocks.some((block) => isBlockAvoided(block, input.avoid)))
      )
    );

    const { combinations, truncated } = findScheduleCombinations(courses, { limit: input.limit });

    return {
      semester,
      combinations: combinations.map((combination) =>
        combination.map(({ sigle, sectionIds }) => ({
          sigle,
          name: sections[sigle][sectionIds[0]].name ?? null,
          interchangeable_sections: sectionIds.map((id) => ({
            section: id,
            nrc: sections[sigle][id].nrc ?? null,
            campus: sections[sigle][id].campus ?? null,
          })),
          // Sin sala: puede variar entre secciones intercambiables
          schedule: formatSchedule(sections[sigle][sectionIds[0]].schedule).map(
            ({ block, day, start, end, type }) => ({ block, day, start, end, type })
          ),
        }))
      ),
      courses_without_allowed_sections: sigles.filter((_, index) => courses[index].length === 0),
      courses_that_always_clash: findIncompatiblePairs(courses),
      has_sections_without_times: courses.some((options) =>
        options.some(({ blocks }) => blocks.length === 0)
      ),
      search_incomplete: truncated,
    };
  },
});
