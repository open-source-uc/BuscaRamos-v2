import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";

import { registerCourseTools } from "@/lib/mcp/tools/courses";
import { registerProgramTools } from "@/lib/mcp/tools/programs";
import { registerReviewTools } from "@/lib/mcp/tools/reviews";
import { registerScheduleTools } from "@/lib/mcp/tools/schedules";
import { BASE_URL } from "@/lib/routes";

const INSTRUCTIONS = `BuscaRamos helps students at Pontificia Universidad Católica de Chile (UC) choose courses. It is an independent student project, not an official UC service.

Vocabulary: "ramo" = course, "sigla" = course code such as IIC2233, "malla" = degree curriculum, "TAV" = summer term, "OFG" / "formación general" = general education courses.

Start with search_courses to find a sigla, then use the other tools with it. Mention how many reviews a rating is based on, and link the course url when recommending one. For official enrollment information, send students to https://buscacursos.uc.cl.`;

function createServer() {
  const server = new McpServer(
    { name: "buscaramos", title: "BuscaRamos", version: "1.0.0", websiteUrl: BASE_URL },
    { instructions: INSTRUCTIONS }
  );

  registerCourseTools(server);
  registerReviewTools(server);
  registerScheduleTools(server);
  registerProgramTools(server);

  return server;
}

/** Sin estado: cada request recibe una instancia nueva del servidor. */
export const mcpHandler = createMcpHandler(createServer, {
  onerror: (error) => console.error("MCP handler error:", error),
});
