/**
 * Utilidades para manejar el calendario académico usando configuración JSON
 */
import type { semester } from "@/lib/icsHorario";
import { academicCalendar } from "@/lib/schedule/academicCalendar";
import type { ValidSemester } from "@/lib/semesters";

const parseDate = (dateString: string): Date => {
  const [year, month, day] = dateString.split("-").map(Number);
  return new Date(year, month - 1, day);
};

/** Fechas de clases de un semestre, o null si su calendario no está configurado. */
export function getAcademicSemester(name: ValidSemester): semester | null {
  const config = academicCalendar[name];
  if (!config) return null;

  return {
    name,
    start: parseDate(config.semesterStart),
    end: parseDate(config.semesterEnd),
    excludedDates: config.excludedDates.map(({ date }) => parseDate(date)),
  };
}
