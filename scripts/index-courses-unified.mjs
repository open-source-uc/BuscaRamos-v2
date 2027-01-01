#!/usr/bin/env node
// Genera courses-unified.json y su índice por prefijo de sigla, sin subir nada.
// Uso: node scripts/index-courses-unified.mjs <courses-unified.json> <carpeta>
// Ver docs/courses-unified-index.md

import { deepStrictEqual } from "node:assert";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Únicos campos que se publican: nada de profesores, cupos ni descripciones
const COURSE_FIELDS = new Set(
  `sigle name credits parsed_meta_data school area categories format campus is_removable
  is_special is_english last_semester semesters`.split(/\s+/)
);
const META_FIELDS = new Set(
  `has_prerequisites has_restrictions has_equivalences unlocks_courses prerequisites restrictions
  equivalences connector unlocks as_prerequisite as_corequisite type courses groups sigle is_coreq
  operator value raw`.split(/\s+/)
);

function checkFields(value, allowed, path) {
  if (Array.isArray(value)) return value.forEach((item) => checkFields(item, allowed, path));
  if (value === null || typeof value !== "object") return;

  for (const [field, child] of Object.entries(value)) {
    if (!allowed.has(field)) throw new Error(`Campo no permitido: ${path}.${field}`);
    checkFields(child, field === "parsed_meta_data" ? META_FIELDS : allowed, `${path}.${field}`);
  }
}

const [input, outDir] = process.argv.slice(2);
if (!input || !outDir) {
  console.error("Uso: node scripts/index-courses-unified.mjs <courses-unified.json> <carpeta>");
  process.exit(1);
}

const courses = JSON.parse(readFileSync(input, "utf8"));
const sigles = Object.keys(courses).sort();
if (sigles.length === 0) throw new Error("El archivo no tiene cursos");

const groups = new Map();
for (const sigle of sigles) {
  if (sigle.length < 3 || sigle !== sigle.trim().toUpperCase() || sigle !== courses[sigle].sigle) {
    throw new Error(`Sigla inválida: ${sigle}`);
  }
  checkFields(courses[sigle], COURSE_FIELDS, sigle);

  const prefix = sigle.slice(0, 3);
  const entry = `${JSON.stringify(sigle)}:${JSON.stringify(courses[sigle])}`;
  groups.set(prefix, [...(groups.get(prefix) ?? []), entry]);
}

const prefixes = {};
const parts = [];
let offset = 1; // después de "{"
for (const [prefix, entries] of groups) {
  const part = entries.join(",");
  const length = Buffer.byteLength(part);
  prefixes[prefix] = [offset, length];
  parts.push(part);
  offset += length + 1; // la coma
}

const unified = Buffer.from(`{${parts.join(",")}}`);
// R2 usa el MD5 como etag cuando el archivo se sube en una sola parte
const index = { etag: createHash("md5").update(unified).digest("hex"), prefixes };

// La unión de los tramos tiene que ser idéntica al original
const union = {};
for (const [start, length] of Object.values(prefixes)) {
  Object.assign(union, JSON.parse(`{${unified.subarray(start, start + length)}}`));
}
deepStrictEqual(union, courses);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "courses-unified.json"), unified);
writeFileSync(join(outDir, "courses-unified-index.json"), JSON.stringify(index));

const largest = Math.max(...Object.values(prefixes).map(([, length]) => length));
console.log(
  `✓ ${sigles.length} cursos en ${groups.size} prefijos (el mayor, ${Math.round(largest / 1024)} KB) → ${outDir}`
);
