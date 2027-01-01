import { z } from "zod";

import type { Operation } from "@/lib/public-api/operation";
import { operations } from "@/lib/public-api/operations";
import {
  prerequisiteGroupSchema,
  restrictionGroupSchema,
} from "@/lib/public-api/operations/courses";
import { API_PATH } from "@/lib/routes";

export interface ParameterDoc {
  name: string;
  in: "path" | "query";
  required: boolean;
  description: string;
  schema: Record<string, unknown> & { type?: string };
}

const errorSchema = z.object({
  error: z.object({
    code: z.enum(["invalid_request", "not_found", "rate_limited", "unavailable"]),
    message: z.string(),
  }),
});

/** search_courses -> SearchCoursesResponse */
const responseName = (name: string) =>
  `${name.replace(/(^|_)(\w)/g, (_, __, letter: string) => letter.toUpperCase())}Response`;

export function getParameters(operation: Operation): ParameterDoc[] {
  const { properties = {}, required = [] } = z.toJSONSchema(operation.input, { io: "input" });

  return Object.entries(properties).map(([name, property]) => {
    // La descripción del esquema está en inglés y es para los agentes
    const { description: _, ...schema } = property as Record<string, unknown>;
    if (schema.maximum === Number.MAX_SAFE_INTEGER) delete schema.maximum;
    return {
      name,
      in: operation.path.includes(`{${name}}`) ? "path" : "query",
      required: required.includes(name),
      description: operation.params[name],
      schema,
    };
  });
}

function buildSchemas() {
  const registry = z.registry<{ id: string }>();
  registry.add(errorSchema, { id: "Error" });
  registry.add(prerequisiteGroupSchema, { id: "PrerequisiteGroup" });
  registry.add(restrictionGroupSchema, { id: "RestrictionGroup" });
  for (const { name, output } of operations) registry.add(output, { id: responseName(name) });

  const { schemas } = z.toJSONSchema(registry, { uri: (id) => `#/components/schemas/${id}` });
  return Object.fromEntries(
    Object.entries(schemas).map(([id, { $schema: _schema, $id: _id, ...schema }]) => [id, schema])
  );
}

const jsonContent = (schema: string) => ({
  "application/json": { schema: { $ref: `#/components/schemas/${schema}` } },
});

function buildOpenApi() {
  return {
    openapi: "3.1.0",
    info: {
      title: "API de BuscaRamos",
      version: "1.0.0",
      description:
        "API pública y de solo lectura con los cursos, reseñas, horarios y mallas de BuscaRamos. Es gratis y no necesitas una clave. BuscaRamos es un proyecto independiente, sin vinculación oficial con la UC.",
      contact: { name: "Open Source eUC", email: "help@osuc.dev" },
    },
    servers: [{ url: API_PATH }],
    tags: [...new Set(operations.map(({ tag }) => tag))].map((name) => ({ name })),
    paths: Object.fromEntries(
      operations.map((operation) => [
        operation.path,
        {
          get: {
            operationId: operation.name,
            tags: [operation.tag],
            summary: operation.summary,
            description: operation.docs,
            parameters: getParameters(operation).map((parameter) => ({
              ...parameter,
              // Las listas van separadas por comas: ?sigles=A,B
              ...(parameter.schema.type === "array" && { style: "form", explode: false }),
            })),
            responses: {
              200: { description: "OK", content: jsonContent(responseName(operation.name)) },
              400: { description: "Algún parámetro no es válido", content: jsonContent("Error") },
              404: { description: "No existe lo que buscas", content: jsonContent("Error") },
              429: {
                description: "Hiciste demasiadas consultas. Espera un minuto y reintenta.",
                content: jsonContent("Error"),
              },
              503: {
                description: "Los datos no están disponibles por ahora",
                content: jsonContent("Error"),
              },
            },
          },
        },
      ])
    ),
    components: { schemas: buildSchemas() },
  };
}

let cached: ReturnType<typeof buildOpenApi> | null = null;
export const getOpenApi = () => (cached ??= buildOpenApi());
