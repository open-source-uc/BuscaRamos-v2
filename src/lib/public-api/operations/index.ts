import type { Operation } from "@/lib/public-api/operation";
import { getCourse, listFilterValues, searchCourses } from "@/lib/public-api/operations/courses";
import { findOfg } from "@/lib/public-api/operations/ofg";
import { getProgram, listPrograms } from "@/lib/public-api/operations/programs";
import { getCourseReviews } from "@/lib/public-api/operations/reviews";
import { buildSchedule, getCourseSections } from "@/lib/public-api/operations/schedules";

/**
 * Fuente única del MCP, la API REST, el OpenAPI y la documentación: lo que se
 * agrega acá aparece en los cuatro.
 */
export const operations: Operation[] = [
  searchCourses,
  getCourse,
  listFilterValues,
  findOfg,
  getCourseReviews,
  getCourseSections,
  buildSchedule,
  listPrograms,
  getProgram,
];
