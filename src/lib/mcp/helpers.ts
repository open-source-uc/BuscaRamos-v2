import type { CallToolResult } from "@modelcontextprotocol/server";
import { z } from "zod";

import {
  calculatePositivePercentage,
  getAttendanceLabel,
  getWorkloadLabel,
} from "@/lib/courseStats";
import type { CourseDB, CourseScore } from "@/types/types";

/** Error cuyo mensaje es útil para el agente y se le puede mostrar tal cual. */
export class ToolInputError extends Error {}

export const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

export const sigleSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .transform((value) => value.toUpperCase())
  .describe('Course code ("sigla"), e.g. "IIC2233"');

export const semesterSchema = z
  .string()
  .regex(/^\d{4}-[123]$/, 'Use the format "YYYY-N", e.g. "2026-2"')
  .describe('"YYYY-N": 1 = March-July, 2 = August-December, 3 = summer term (TAV)');

/** Ejecuta una herramienta y serializa su resultado, sin filtrar errores internos. */
export async function runTool(fn: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return { content: [{ type: "text", text: JSON.stringify(await fn()) }] };
  } catch (error) {
    if (error instanceof ToolInputError) {
      return { isError: true, content: [{ type: "text", text: error.message }] };
    }
    console.error("MCP tool error:", error);
    return {
      isError: true,
      content: [{ type: "text", text: "BuscaRamos data is unavailable right now. Try again." }],
    };
  }
}

/** Minúsculas y sin tildes: los datos mezclan "Antropologia" y "Antropología". */
export const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export function summarizeStats(stats: Omit<CourseDB, "id" | "sort_index"> | CourseScore | null) {
  const total = stats ? stats.likes + stats.superlikes + stats.dislikes : 0;
  // Sin reseñas, los promedios de la base son valores por defecto y no datos
  if (!stats || total === 0) return { review_count: 0 };

  return {
    review_count: total,
    positive_percentage: calculatePositivePercentage(stats.likes, stats.superlikes, stats.dislikes),
    workload: getWorkloadLabel(
      stats.votes_low_workload,
      stats.votes_medium_workload,
      stats.votes_high_workload
    ),
    attendance: getAttendanceLabel(
      stats.votes_mandatory_attendance,
      stats.votes_optional_attendance,
      0
    ),
    avg_weekly_hours:
      stats.avg_weekly_hours === null ? null : Math.round(stats.avg_weekly_hours * 10) / 10,
  };
}
