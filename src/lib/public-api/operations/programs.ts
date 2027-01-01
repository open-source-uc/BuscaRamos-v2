import { z } from "zod";

import { getProgramWithCourses } from "@/lib/programCurriculum";
import { customCodeParser, getPrograms } from "@/lib/programs";
import { PublicApiError } from "@/lib/public-api/helpers";
import { defineOperation } from "@/lib/public-api/operation";

export const listPrograms = defineOperation({
  name: "list_programs",
  path: "/programs",
  tag: "Mallas",
  title: "List degree programs",
  description:
    'List the degree programs whose curriculum ("malla") is available. Only some UC programs are covered.',
  summary: "Listar las carreras con malla",
  docs: "Lista las carreras que tienen malla en BuscaRamos. Por ahora son solo algunas.",
  params: {},
  example: "/programs",
  input: z.object({}),
  output: z.object({
    programs: z.array(
      z.object({
        id: z.string(),
        name: z.string(),
        school: z.string(),
        level: z.string(),
        campus: z.string(),
        semesters: z.int().meta({ description: "Cantidad de semestres" }),
      })
    ),
  }),
  run: async () => ({
    programs: getPrograms().map(({ id, name, school, level, campus, semesters }) => ({
      id,
      name,
      school,
      level,
      campus,
      semesters: semesters.length,
    })),
  }),
});

export const getProgram = defineOperation({
  name: "get_program",
  path: "/programs/{id}",
  tag: "Mallas",
  title: "Get a degree curriculum",
  description:
    'Get a program\'s suggested curriculum ("malla"), semester by semester. Entries with is_course = false are elective or general education slots rather than specific courses.',
  summary: "Obtener la malla de una carrera",
  docs: "Entrega la malla sugerida, semestre a semestre. Si is_course es false, es un cupo para un optativo o un curso de formación general.",
  params: { id: "Id de la carrera, como LICC" },
  example: "/programs/LICC",
  input: z.object({
    id: z.string().trim().max(32).describe('Program id from list_programs, e.g. "LICC"'),
  }),
  output: z.object({
    id: z.string(),
    name: z.string(),
    school: z.string(),
    campus: z.string(),
    semesters: z.array(
      z.object({
        number: z.int(),
        courses: z.array(
          z.object({
            is_course: z.boolean(),
            code: z.string().meta({ description: "Sigla del curso o código del cupo" }),
            name: z.string(),
            credits: z.number().nullable(),
          })
        ),
      })
    ),
  }),
  run: async ({ id }) => {
    const program = getPrograms().find((item) => item.id.toUpperCase() === id.toUpperCase());
    if (!program) {
      throw new PublicApiError(
        "not_found",
        `Program ${id} not found.`,
        "Use list_programs to see the ids."
      );
    }

    const semesters = await getProgramWithCourses(program);
    return {
      id: program.id,
      name: program.name,
      school: program.school,
      campus: program.campus,
      semesters: semesters.map(({ number, courseCodes, courses }) => ({
        number,
        courses: courseCodes.map((code, index) => {
          const course = courses[index];
          return {
            is_course: !!course,
            code,
            name: course?.name ?? customCodeParser(code),
            credits: course?.credits ?? null,
          };
        }),
      })),
    };
  },
});
