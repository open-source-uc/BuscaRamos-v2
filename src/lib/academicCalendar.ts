/**
 * Utilidades para manejar el calendario académico usando configuración JSON
 */
import { CURRENT_SEMESTER } from "@/lib/currentSemester";
import type { semester } from "@/lib/icsHorario";
import { academicCalendar } from "@/lib/schedule/academicCalendar";

const stringToIcs = (dateString: string): [number, number, number] => {
  const [year, month, day] = dateString.split("-");
  return [parseInt(year, 10), parseInt(month, 10) - 1, parseInt(day, 10)];
};

type AcademicCalendar = typeof academicCalendar;
type AcademicSemesterKey = keyof AcademicCalendar;
type AcademicSemester = AcademicCalendar[AcademicSemesterKey];
type AcademicExcludedDate = AcademicSemester["excludedDates"][number];

/**
 * Devuelve el semestre configurado más reciente que no sea posterior al pedido.
 * El TAV (YYYY-3) no siempre tiene calendario; en ese caso se usa el semestre
 * anterior en vez de romper las páginas que importan este módulo.
 */
function resolveSemesterKey(target: string): AcademicSemesterKey {
  // "YYYY-N" ordena cronológicamente como texto
  const keys = (Object.keys(academicCalendar) as AcademicSemesterKey[]).sort();
  const resolved = keys.filter((key) => key <= target).at(-1) ?? keys[0];

  if (resolved !== target) {
    console.warn(`Missing academic calendar for semester ${target}, using ${resolved}`);
  }

  return resolved;
}

const semesterKey = resolveSemesterKey(CURRENT_SEMESTER);
const semesterConfig = academicCalendar[semesterKey];

const SEMESTER_START = new Date(...stringToIcs(semesterConfig.semesterStart));
const SEMESTER_END = new Date(...stringToIcs(semesterConfig.semesterEnd));

const EXCLUDED_DATES = semesterConfig.excludedDates.map(
  ({ date }: AcademicExcludedDate) => new Date(...stringToIcs(date))
);

export const ACTUAL_SEMESTER: semester = {
  name: semesterKey,
  start: SEMESTER_START,
  end: SEMESTER_END,
  excludedDates: EXCLUDED_DATES,
};
