import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

import { loadCatalog, loadSemesterSections } from "@/lib/mcp/data";
import { READ_ONLY, runTool, semesterSchema, sigleSchema, ToolInputError } from "@/lib/mcp/helpers";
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

const SEATS_NOTE =
  "Seats change constantly and are not included. Check https://buscacursos.uc.cl before enrolling.";

function formatBlock(code: string) {
  const block = BLOCK_MAP[code];
  if (!block) return code;
  const end = TIME_RANGES[block.hora as keyof typeof TIME_RANGES];
  return `${DAY_NAMES[block.dia]} ${block.hora}-${end}`;
}

const formatSchedule = (schedule: CourseSection["schedule"]) =>
  Object.entries(schedule)
    .sort(([a], [b]) => "lmwjvs".indexOf(a[0]) - "lmwjvs".indexOf(b[0]) || a.localeCompare(b))
    .map(([code, [type, room]]) => ({ time: formatBlock(code), type, room }));

async function resolveSemester(requested: string | undefined) {
  const semester = requested ?? (await loadCatalog()).latestSemester;
  const sections = await loadSemesterSections(semester);
  if (!sections) {
    const { latestSemester } = await loadCatalog();
    throw new ToolInputError(
      `There is no schedule data for ${semester}. The latest semester with data is ${latestSemester}.`
    );
  }
  return { semester, sections };
}

const optionalSemester = semesterSchema
  .optional()
  .describe(
    '"YYYY-N". Defaults to the latest semester with data, which may not be the current one.'
  );

export function registerScheduleTools(server: McpServer) {
  server.registerTool(
    "get_course_sections",
    {
      title: "Get course sections",
      description:
        "Get a course's sections in a semester: NRC (enrollment number), class times, rooms, campus and total quota. Common class types: CLAS = lecture, AYU = teaching assistant session, LAB = lab, TAL = workshop.",
      annotations: READ_ONLY,
      inputSchema: z.object({ sigle: sigleSchema, semester: optionalSemester }),
    },
    (input) =>
      runTool(async () => {
        const { semester, sections } = await resolveSemester(input.semester);
        const course = sections[input.sigle];
        if (!course || Object.keys(course).length === 0) {
          throw new ToolInputError(
            `${input.sigle} has no sections in ${semester}. Use get_course to see when it was offered.`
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
          note: SEATS_NOTE,
        };
      })
  );

  server.registerTool(
    "build_schedule",
    {
      title: "Build a schedule",
      description:
        "Find section combinations without time clashes for up to 8 courses in one semester. Any overlap counts as a clash, including teaching assistant sessions. Does not check prerequisites, seats, exam dates or travel time between campuses.",
      annotations: READ_ONLY,
      inputSchema: z.object({
        sigles: z.array(sigleSchema).min(1).max(8),
        semester: optionalSemester,
        avoid: z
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
          ),
        pinned_sections: z
          .array(z.object({ sigle: sigleSchema, section: z.string().trim() }))
          .max(8)
          .default([])
          .describe("Force a specific section for a course"),
        limit: z.number().int().min(1).max(10).default(5),
      }),
    },
    (input) =>
      runTool(async () => {
        const { semester, sections } = await resolveSemester(input.semester);
        const sigles = [...new Set(input.sigles)];

        const missing = sigles.filter((sigle) => !Object.keys(sections[sigle] ?? {}).length);
        if (missing.length > 0) {
          throw new ToolInputError(`No sections in ${semester} for: ${missing.join(", ")}.`);
        }

        const pinned = new Map(input.pinned_sections.map((pin) => [pin.sigle, pin.section]));
        for (const [sigle, section] of pinned) {
          if (!sigles.includes(sigle)) {
            throw new ToolInputError(`${sigle} is pinned but is not in sigles.`);
          }
          if (!sections[sigle][section]) {
            throw new ToolInputError(
              `${sigle} has no section ${section} in ${semester}. Available: ${Object.keys(sections[sigle]).join(", ")}.`
            );
          }
        }

        const isAvoided = (block: string) =>
          input.avoid.includes(block) || input.avoid.includes(block[0]);

        const courses = sigles.map((sigle) =>
          groupSectionsByBlocks(
            sigle,
            Object.entries(sections[sigle])
              .filter(([id]) => !pinned.has(sigle) || pinned.get(sigle) === id)
              .map(([id, section]) => ({ id, blocks: Object.keys(section.schedule) }))
              .filter(({ blocks }) => !blocks.some(isAvoided))
          )
        );

        const { combinations, truncated } = findScheduleCombinations(courses, {
          limit: input.limit,
        });

        return {
          semester,
          combinations: combinations.map((combination) =>
            combination.map(({ sigle, sectionIds }) => ({
              sigle,
              name: sections[sigle][sectionIds[0]].name ?? null,
              // Secciones con el mismo horario: cualquiera sirve
              interchangeable_sections: sectionIds.map((id) => ({
                section: id,
                nrc: sections[sigle][id].nrc ?? null,
                campus: sections[sigle][id].campus ?? null,
              })),
              schedule: formatSchedule(sections[sigle][sectionIds[0]].schedule).map(
                ({ time, type }) => ({ time, type })
              ),
            }))
          ),
          ...(combinations.length === 0 && {
            why_none: {
              courses_without_sections_outside_avoided_times: sigles.filter(
                (_, index) => courses[index].length === 0
              ),
              courses_that_always_clash: findIncompatiblePairs(courses),
            },
          }),
          ...(truncated && {
            search_incomplete:
              "There were too many combinations to check them all. Pin a section or remove a course.",
          }),
          ...(courses.some((options) => options.some(({ blocks }) => blocks.length === 0)) && {
            warning: "Sections with an empty schedule have no published times, so they may clash.",
          }),
          note: SEATS_NOTE,
        };
      })
  );
}
