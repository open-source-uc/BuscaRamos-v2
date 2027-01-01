import { mcpHandler } from "@/lib/mcp/server";
import { isRateLimited, withCors } from "@/lib/public-api/http";

export const dynamic = "force-dynamic";

const METHODS = "GET, POST, DELETE, OPTIONS";

async function handle(request: Request): Promise<Response> {
  if (await isRateLimited(request, "mcp")) {
    return withCors(
      Response.json(
        { jsonrpc: "2.0", id: null, error: { code: -32000, message: "Too many requests" } },
        { status: 429, headers: { "Retry-After": "60" } }
      ),
      request,
      METHODS
    );
  }

  return withCors(await mcpHandler.fetch(request), request, METHODS);
}

export { handle as GET, handle as POST, handle as DELETE };

export function OPTIONS(request: Request) {
  return withCors(new Response(null, { status: 204 }), request, METHODS);
}
