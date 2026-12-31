import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { READ_ONLY, runTool, ToolInputError } from "@/lib/mcp/helpers";
import { getProgramWithCourses } from "@/lib/programCurriculum";
import { customCodeParser, getPrograms } from "@/lib/programs";

export function registerProgramTools(server: McpServer) {
  server.registerTool(
    "list_programs",
    {
      title: "List degree programs",
      description:
        'List the degree programs whose curriculum ("malla") is available. Only some UC programs are covered.',
      annotations: READ_ONLY,
      inputSchema: z.object({}),
    },
    () =>
      runTool(async () => ({
        programs: getPrograms().map(({ id, name, school, level, campus, semesters }) => ({
          id,
          name,
          school,
          level,
          campus,
          semesters: semesters.length,
        })),
      }))
  );

  server.registerTool(
    "get_program",
    {
      title: "Get a degree curriculum",
      description:
        'Get a program\'s suggested curriculum ("malla"), semester by semester. Entries with is_course = false are elective or general education slots rather than specific courses.',
      annotations: READ_ONLY,
      inputSchema: z.object({
        id: z.string().trim().max(32).describe('Program id from list_programs, e.g. "LICC"'),
      }),
    },
    ({ id }) =>
      runTool(async () => {
        const program = getPrograms().find((item) => item.id.toUpperCase() === id.toUpperCase());
        if (!program) {
          throw new ToolInputError(`Program ${id} not found. Use list_programs to see the ids.`);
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
              return course
                ? { is_course: true, sigle: code, name: course.name, credits: course.credits }
                : { is_course: false, code, name: customCodeParser(code) };
            }),
          })),
        };
      })
  );
}
