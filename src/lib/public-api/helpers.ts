import { z } from "zod";

import {
  calculatePositivePercentage,
  getAttendanceLabel,
  getWorkloadLabel,
} from "@/lib/courseStats";
import type { CourseDB, CourseScore } from "@/types/types";

/** Error causado por la consulta: su mensaje se puede mostrar tal cual. */
export class PublicApiError extends Error {
  constructor(
    readonly code: "not_found" | "invalid_request",
    message: string,
    /** Sugerencia para agentes: qué herramienta usar para corregirlo */
    readonly toolHint?: string
  ) {
    super(message);
  }
}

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

/** Minúsculas y sin tildes: los datos mezclan "Antropologia" y "Antropología". */
export const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

export const ratingsSchema = z
  .object({
    review_count: z.int().meta({ description: "Cantidad de reseñas" }),
    positive_percentage: z.int().nullable().meta({
      description: "Porcentaje de opiniones positivas. Los superlikes cuentan doble.",
    }),
    workload: z
      .enum(["low", "medium", "high"])
      .nullable()
      .meta({ description: "Carga más votada" }),
    attendance: z
      .enum(["mandatory", "optional"])
      .nullable()
      .meta({ description: "Tipo de asistencia más votado" }),
    avg_weekly_hours: z
      .number()
      .nullable()
      .meta({ description: "Promedio de horas semanales de dedicación" }),
  })
  .meta({ description: "Resumen de reseñas. Sin reseñas, todo salvo review_count es null." });

const WORKLOAD_VALUES: Record<string, "low" | "medium" | "high"> = {
  Baja: "low",
  Media: "medium",
  Alta: "high",
};
const ATTENDANCE_VALUES: Record<string, "mandatory" | "optional"> = {
  Obligatoria: "mandatory",
  Opcional: "optional",
};

export function summarizeRatings(
  stats: CourseDB | CourseScore | null
): z.input<typeof ratingsSchema> {
  const total = stats ? stats.likes + stats.superlikes + stats.dislikes : 0;
  // Sin reseñas, los promedios de la base son valores por defecto y no datos
  if (!stats || total === 0) {
    return {
      review_count: 0,
      positive_percentage: null,
      workload: null,
      attendance: null,
      avg_weekly_hours: null,
    };
  }

  const workload = getWorkloadLabel(
    stats.votes_low_workload,
    stats.votes_medium_workload,
    stats.votes_high_workload
  );
  const attendance = getAttendanceLabel(
    stats.votes_mandatory_attendance,
    stats.votes_optional_attendance,
    0
  );

  return {
    review_count: total,
    positive_percentage: calculatePositivePercentage(stats.likes, stats.superlikes, stats.dislikes),
    workload: WORKLOAD_VALUES[workload] ?? null,
    attendance: ATTENDANCE_VALUES[attendance] ?? null,
    avg_weekly_hours:
      stats.avg_weekly_hours === null ? null : Math.round(stats.avg_weekly_hours * 10) / 10,
  };
}
