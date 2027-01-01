import Fuse from "fuse.js";

import { convertCourseDataToSections } from "@/lib/scheduleMatrix";
import type { CourseJSON, CourseScore, CourseSections } from "@/types/types";

const PUBLIC_DATA_URL = "https://public.osuc.dev";
const CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHED_SEMESTERS = 2;

export interface Catalog {
  courses: CourseScore[];
  bySigle: Map<string, CourseScore>;
  fuse: Fuse<CourseScore>;
  latestSemester: string;
}

// Solo se guardan valores ya resueltos: en Workers, un request no puede esperar
// de forma segura una promesa de I/O iniciada por otro request.
let catalogCache: { value: Catalog; loadedAt: number } | null = null;
const semesterCache = new Map<string, { value: CourseSections; loadedAt: number }>();

const isFresh = (entry: { loadedAt: number } | null | undefined) =>
  !!entry && Date.now() - entry.loadedAt < CACHE_TTL_MS;

export async function loadCatalog(): Promise<Catalog> {
  if (catalogCache && isFresh(catalogCache)) return catalogCache.value;

  const res = await fetch(`${PUBLIC_DATA_URL}/courses-score.ndjson`);
  if (!res.ok) throw new Error(`Error fetching courses-score.ndjson: HTTP ${res.status}`);

  const courses = (await res.text())
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as CourseScore);

  const value: Catalog = {
    courses,
    bySigle: new Map(courses.map((course) => [course.sigle, course])),
    fuse: new Fuse(courses, {
      keys: ["name", "sigle"],
      threshold: 0.3,
      ignoreLocation: true,
      ignoreDiacritics: true,
    }),
    // "YYYY-N" ordena cronológicamente como texto
    latestSemester: courses.reduce(
      (latest, { last_semester }) => (last_semester > latest ? last_semester : latest),
      ""
    ),
  };

  catalogCache = { value, loadedAt: Date.now() };
  return value;
}

/** Secciones de todos los cursos de un semestre, o null si no hay datos publicados. */
export async function loadSemesterSections(semester: string): Promise<CourseSections | null> {
  const cached = semesterCache.get(semester);
  if (cached && isFresh(cached)) return cached.value;

  const res = await fetch(`${PUBLIC_DATA_URL}/${semester}.json`);
  // No esperar res.body.cancel(): Next duplica el body y esa promesa no termina
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Error fetching ${semester}.json: HTTP ${res.status}`);

  // El archivo pesa varios MB por el historial de cupos; la conversión conserva
  // solo los campos de cada sección y el resto queda libre para el GC.
  const value = convertCourseDataToSections((await res.json()) as CourseJSON);

  semesterCache.delete(semester);
  while (semesterCache.size >= MAX_CACHED_SEMESTERS) {
    semesterCache.delete(semesterCache.keys().next().value!);
  }
  semesterCache.set(semester, { value, loadedAt: Date.now() });
  return value;
}
