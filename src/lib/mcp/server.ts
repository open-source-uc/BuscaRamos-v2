import { createMcpHandler, McpServer, type CallToolResult } from "@modelcontextprotocol/server";

import { PublicApiError } from "@/lib/public-api/helpers";
import type { Operation } from "@/lib/public-api/operation";
import { operations } from "@/lib/public-api/operations";
import { BASE_URL } from "@/lib/routes";

const INSTRUCTIONS = `BuscaRamos helps students at Pontificia Universidad Católica de Chile (UC) choose courses. It is an independent student project, not an official UC service.

Vocabulary: "ramo" = course, "sigla" = course code such as IIC2233, "malla" = degree curriculum, "TAV" = summer term, "OFG" / "formación general" = general education courses.

Start with search_courses to find a sigla, then use the other tools with it. For general education electives, use find_ofg. Mention how many reviews a rating is based on, and link the course url when recommending one. For official enrollment information, send students to https://buscacursos.uc.cl.`;

const textResult = (text: string, isError = false): CallToolResult => ({
  content: [{ type: "text", text }],
  ...(isError && { isError }),
});

/** Ejecuta una operación sin filtrar errores internos al agente. */
async function runTool(operation: Operation, input: unknown): Promise<CallToolResult> {
  try {
    return textResult(JSON.stringify(await operation.run(input as never)));
  } catch (error) {
    if (error instanceof PublicApiError) {
      return textResult([error.message, error.toolHint].filter(Boolean).join(" "), true);
    }
    console.error("MCP tool error:", error);
    return textResult("BuscaRamos data is unavailable right now. Try again.", true);
  }
}

function createServer() {
  const server = new McpServer(
    { name: "buscaramos", title: "BuscaRamos", version: "1.0.0", websiteUrl: BASE_URL },
    { instructions: INSTRUCTIONS }
  );

  for (const operation of operations) {
    server.registerTool(
      operation.name,
      {
        title: operation.title,
        description: operation.description,
        inputSchema: operation.input,
        annotations: {
          readOnlyHint: true,
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: false,
        },
      },
      (input) => runTool(operation, input)
    );
  }

  return server;
}

/** Sin estado: cada request recibe una instancia nueva del servidor. */
export const mcpHandler = createMcpHandler(createServer, {
  onerror: (error) => console.error("MCP handler error:", error),
});
