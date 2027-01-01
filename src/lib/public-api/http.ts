import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Los endpoints públicos no usan cookies ni sesiones, así que es seguro aceptar
 * cualquier origen.
 */
export function withCors(response: Response, request: Request, methods: string): Response {
  const headers = new Headers(response.headers);
  headers.set("Access-Control-Allow-Origin", "*");
  headers.set("Access-Control-Allow-Methods", methods);
  headers.set(
    "Access-Control-Allow-Headers",
    request.headers.get("Access-Control-Request-Headers") ?? "Content-Type, Accept"
  );
  headers.set("Access-Control-Expose-Headers", "Retry-After");
  headers.set("Access-Control-Max-Age", "86400");
  headers.set("Vary", "Access-Control-Request-Headers");
  return new Response(response.body, { status: response.status, headers });
}

/** Límite por IP, con un cupo aparte para cada superficie. */
export async function isRateLimited(request: Request, scope: "mcp" | "api"): Promise<boolean> {
  const limiter = getCloudflareContext().env.PUBLIC_RATE_LIMITER;
  const ip = request.headers.get("cf-connecting-ip");
  if (!limiter || !ip) return false;

  const { success } = await limiter.limit({ key: `${scope}:${ip}` });
  return !success;
}
