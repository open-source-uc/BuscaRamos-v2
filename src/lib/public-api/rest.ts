import type { Operation } from "@/lib/public-api/operation";
import { getParameters, type ParameterDoc } from "@/lib/public-api/openapi";
import { operations } from "@/lib/public-api/operations";
import { PublicApiError } from "@/lib/public-api/helpers";
import { BASE_URL, OPENAPI_PATH, ROUTES } from "@/lib/routes";

const STATUS = { invalid_request: 400, not_found: 404 } as const;

export const errorResponse = (status: number, code: string, message: string) =>
  Response.json(
    { error: { code, message } },
    {
      status,
      headers: { "Cache-Control": "no-store", ...(status === 429 && { "Retry-After": "60" }) },
    }
  );

function matchPath(template: string, segments: string[]): Record<string, string> | null {
  const parts = template.slice(1).split("/");
  if (parts.length !== segments.length) return null;

  const params: Record<string, string> = {};
  for (const [index, part] of parts.entries()) {
    if (part.startsWith("{")) params[part.slice(1, -1)] = segments[index];
    else if (part !== segments[index]) return null;
  }
  return params;
}

function findOperation(segments: string[]) {
  for (const operation of operations) {
    const pathParams = matchPath(operation.path, segments);
    if (pathParams) return { operation, pathParams };
  }
  return null;
}

/** Los valores que no calzan con el tipo quedan como texto y los rechaza zod. */
function parseValue({ schema }: ParameterDoc, values: string[]): unknown {
  if (schema.type === "array") {
    return values.flatMap((value) => value.split(",")).filter((value) => value.trim() !== "");
  }
  const value = values[values.length - 1];
  if (schema.type === "integer" && /^-?\d+$/.test(value)) return Number(value);
  if (schema.type === "boolean" && (value === "true" || value === "false")) return value === "true";
  return value;
}

function parseInput(
  operation: Operation,
  pathParams: Record<string, string>,
  query: URLSearchParams
) {
  const parameters = getParameters(operation);
  const allowed = parameters.filter((parameter) => parameter.in === "query");
  const unknown = [...new Set(query.keys())].filter(
    (key) => !allowed.some(({ name }) => name === key)
  );
  if (unknown.length > 0) {
    throw new PublicApiError("invalid_request", `Unknown parameters: ${unknown.join(", ")}.`);
  }

  const raw: Record<string, unknown> = { ...pathParams };
  for (const parameter of allowed) {
    const values = query.getAll(parameter.name);
    if (values.length > 0) raw[parameter.name] = parseValue(parameter, values);
  }

  const parsed = operation.input.safeParse(raw);
  if (!parsed.success) {
    throw new PublicApiError(
      "invalid_request",
      parsed.error.issues.map(({ path, message }) => `${path.join(".")}: ${message}`).join("; ")
    );
  }
  return parsed.data;
}

export async function handleRestRequest(segments: string[], query: URLSearchParams) {
  if (segments.length === 0) {
    return Response.json({
      documentation: `${BASE_URL}${ROUTES.DEVELOPERS}`,
      openapi: `${BASE_URL}${OPENAPI_PATH}`,
    });
  }

  const match = findOperation(segments);
  if (!match) return errorResponse(404, "not_found", "This endpoint does not exist.");

  try {
    const input = parseInput(match.operation, match.pathParams, query);
    return Response.json(await match.operation.run(input as never), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch (error) {
    if (error instanceof PublicApiError) {
      return errorResponse(STATUS[error.code], error.code, error.message);
    }
    console.error("Public API error:", error);
    return errorResponse(
      503,
      "unavailable",
      "BuscaRamos data is unavailable right now. Try again."
    );
  }
}
