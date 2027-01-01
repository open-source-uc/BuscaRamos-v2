"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";

import { R2PUBLIC } from "@/lib/binding";
import type { CoursesUnifiedMap, UnifiedCourse } from "@/types/coursesUnified";

export type CourseStaticData = UnifiedCourse & { description?: string };

/**
 * courses-unified.json pesa 7 MB y leerlo entero supera la CPU permitida por solicitud.
 * El índice dice en qué bytes está cada prefijo de sigla, para leer solo ese tramo.
 * Ver docs/courses-unified-index.md.
 */
interface CoursesIndex {
  etag: string;
  prefixes: Record<string, [offset: number, length: number]>;
}

const PUBLIC_DATA_URL = "https://public.osuc.dev";
const UNIFIED_KEY = "courses-unified.json";
const INDEX_KEY = "courses-unified-index.json";
const CACHE_TTL_MS = 30 * 60 * 1000;

// Solo se guardan valores ya resueltos: en Workers, un request no puede esperar
// de forma segura una promesa de I/O iniciada por otro request.
const cache = new Map<string, { value: unknown; loadedAt: number }>();
// Lecturas en curso de cada request, para no pedir dos veces lo mismo
const pendingByRequest = new WeakMap<object, Map<string, Promise<unknown>>>();

function getCached<T>(key: string): T | undefined {
  const entry = cache.get(key);
  return entry && Date.now() - entry.loadedAt < CACHE_TTL_MS ? (entry.value as T) : undefined;
}

async function loadOnce<T>(key: string, load: () => Promise<T>): Promise<T> {
  const cached = getCached<T>(key);
  if (cached) return cached;

  const { ctx } = getCloudflareContext();
  const pending = pendingByRequest.get(ctx) ?? new Map<string, Promise<unknown>>();
  pendingByRequest.set(ctx, pending);

  let promise = pending.get(key) as Promise<T> | undefined;
  if (!promise) {
    promise = load()
      .then((value) => {
        cache.set(key, { value, loadedAt: Date.now() });
        return value;
      })
      .finally(() => pending.delete(key));
    pending.set(key, promise);
  }
  return promise;
}

/** Lee un archivo público, o un tramo si el archivo sigue siendo el del índice. */
async function readPublicFile(
  key: string,
  part?: { etag: string; offset: number; length: number }
): Promise<string> {
  const object = await R2PUBLIC().get(
    key,
    part && {
      onlyIf: { etagMatches: part.etag },
      range: { offset: part.offset, length: part.length },
    }
  );
  if (object) {
    if (!("body" in object)) throw new Error(`${key} does not match its index`);
    return object.text();
  }

  // En desarrollo el bucket local está vacío
  const res = await fetch(
    `${PUBLIC_DATA_URL}/${key}`,
    part && {
      headers: {
        "If-Match": `"${part.etag}"`,
        Range: `bytes=${part.offset}-${part.offset + part.length - 1}`,
      },
    }
  );
  if (!res.ok) throw new Error(`Error fetching ${key}: HTTP ${res.status}`);
  return res.text();
}

/** Falla si el índice no corresponde a los datos publicados, para no dar por inexistente un curso nuevo. */
async function readIndex(): Promise<CoursesIndex> {
  const [text, unified] = await Promise.all([
    readPublicFile(INDEX_KEY),
    R2PUBLIC().head(UNIFIED_KEY),
  ]);
  const index = JSON.parse(text) as CoursesIndex;
  if (unified && unified.etag !== index.etag) throw new Error(`${INDEX_KEY} is out of date`);
  return index;
}

async function loadPrefix(prefix: string, retry = true): Promise<CoursesUnifiedMap> {
  const index = await loadOnce(INDEX_KEY, readIndex);
  const range = index.prefixes[prefix];
  // Ningún curso empieza así (bots, siglas inventadas): no hay nada que descargar
  if (!range) return {};

  const [offset, length] = range;
  try {
    return await loadOnce(
      prefix,
      async () =>
        JSON.parse(
          `{${await readPublicFile(UNIFIED_KEY, { etag: index.etag, offset, length })}}`
        ) as CoursesUnifiedMap
    );
  } catch (error) {
    if (!retry) throw error;
    // Los datos pudieron cambiar después de guardar el índice: se lee de nuevo
    if (getCached(INDEX_KEY) === index) cache.delete(INDEX_KEY);
    return loadPrefix(prefix, false);
  }
}

async function loadCourses(prefix: string): Promise<CoursesUnifiedMap> {
  const full = getCached<CoursesUnifiedMap>(UNIFIED_KEY);
  if (full) return full;

  try {
    return await loadPrefix(prefix);
  } catch (error) {
    // Sin un índice al día se usa el archivo completo, que es lento pero correcto
    return loadOnce(UNIFIED_KEY, async () => {
      console.warn(`Falling back to the full ${UNIFIED_KEY}:`, error);
      return JSON.parse(await readPublicFile(UNIFIED_KEY)) as CoursesUnifiedMap;
    });
  }
}

const normalizeSigle = (sigle: string) => sigle.trim().toUpperCase();

export async function getCourseStaticData(sigle: string): Promise<CourseStaticData | null> {
  try {
    const key = normalizeSigle(sigle);
    const courses = await loadCourses(key.slice(0, 3));
    return courses[key] ?? null;
  } catch (error) {
    console.error(`Error loading course data for ${sigle}:`, error);
    return null;
  }
}
