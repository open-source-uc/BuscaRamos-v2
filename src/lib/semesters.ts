import { computeCurrentSemester } from "@/lib/currentSemester";

/** Semestres con datos publicados en https://public.osuc.dev/{semestre}.json, del más nuevo al más antiguo. */
export const SEMESTERS = [
  "2027-1",
  "2026-3",
  "2026-2",
  "2026-1",
  "2025-2",
  "2025-1",
  "2024-3",
  "2024-2",
  "2024-1",
] as const;

export type ValidSemester = (typeof SEMESTERS)[number];

/** El semestre que se está planificando: el último con oferta publicada. */
export const LATEST_SEMESTER: ValidSemester = SEMESTERS[0];

/**
 * Un ramo sigue ofreciéndose si aparece en el semestre en curso o en uno posterior.
 * Si el semestre en curso todavía no tiene datos, se compara con el último publicado.
 */
export function isCurrentlyOffered(lastSemester: string): boolean {
  const today = computeCurrentSemester();
  return lastSemester >= (today < LATEST_SEMESTER ? today : LATEST_SEMESTER);
}

/** "2026-3" -> "2026-3 TAV (actual)", "2027-1" -> "2027-1 (próximo)" */
export function getSemesterLabel(semester: string): string {
  const today = computeCurrentSemester();
  const name = semester.endsWith("-3") ? `${semester} TAV` : semester;
  if (semester === today) return `${name} (actual)`;
  return semester > today ? `${name} (próximo)` : name;
}
