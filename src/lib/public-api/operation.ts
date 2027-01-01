import type { z } from "zod";

type StringKeys<T> = Extract<keyof T, string>;

interface OperationDefinition<I extends z.ZodObject, O extends z.ZodType> {
  /** Nombre de la herramienta MCP y operationId en OpenAPI */
  name: string;
  /** Ruta REST bajo /api/v1; los {parámetros} deben existir en input */
  path: string;
  tag: string;
  /** Textos en inglés, para los agentes que usan el MCP */
  title: string;
  description: string;
  /** Textos en español, para la documentación de la API */
  summary: string;
  docs: string;
  params: Record<StringKeys<z.output<I>>, string>;
  /** Ruta de ejemplo, con sus parámetros */
  example: string;
  input: I;
  output: O;
  run: (input: z.output<I>) => Promise<z.input<O>>;
}

export type Operation = Omit<OperationDefinition<z.ZodObject, z.ZodType>, "run" | "params"> & {
  params: Record<string, string>;
  run: (input: never) => Promise<unknown>;
};

/** Una operación pública: se expone a la vez como herramienta MCP y endpoint REST. */
export function defineOperation<I extends z.ZodObject, O extends z.ZodType>(
  definition: OperationDefinition<I, O>
): Operation {
  return definition as unknown as Operation;
}
