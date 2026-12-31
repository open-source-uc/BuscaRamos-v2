import { getCloudflareContext } from "@opennextjs/cloudflare";

import { mcpHandler } from "@/lib/mcp/server";

export const dynamic = "force-dynamic";

/**
 * Endpoint MCP público y de solo lectura. No usa cookies ni sesiones, así que
 * es seguro aceptar cualquier origen.
 */
function withCors(response: Response, request: Request): Response {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  headers.set(
    "Access-Control-Allow-Headers",
    request.headers.get("Access-Control-Request-Headers") ?? "Content-Type, Accept"
  );
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("Vary", "Access-Control-Request-Headers");
  return new Response(response.body, { status: response.status, headers });
}

async function isRateLimited(request: Request): Promise<boolean> {
  const limiter = getCloudflareContext().env.MCP_RATE_LIMITER;
  const ip = request.headers.get("cf-connecting-ip");
  if (!limiter || !ip) return false;

  const { success } = await limiter.limit({ key: ip });
  return !success;
}

async function handle(request: Request): Promise<Response> {
  if (await isRateLimited(request)) {
    return withCors(
      Response.json(
        { jsonrpc: "2.0", id: null, error: { code: -32000, message: "Too many requests" } },
        { status: 429, headers: { "Retry-After": "60" } }
      ),
      request
    );
  }

  return withCors(await mcpHandler.fetch(request), request);
}

export { handle as GET, handle as POST, handle as DELETE };

export function OPTIONS(request: Request) {
  return withCors(new Response(null, { status: 204 }), request);
}
