import type { NextRequest } from "next/server";

import { isRateLimited, withCors } from "@/lib/public-api/http";
import { getOpenApi } from "@/lib/public-api/openapi";
import { errorResponse, handleRestRequest } from "@/lib/public-api/rest";

export const dynamic = "force-dynamic";

const METHODS = "GET, OPTIONS";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path?: string[] }> }
) {
  const { path = [] } = await params;

  // Sin límite: Swagger lo necesita para cargar y se genera una sola vez
  if (path.join("/") === "openapi.json") {
    return withCors(
      Response.json(getOpenApi(), { headers: { "Cache-Control": "public, max-age=300" } }),
      request,
      METHODS
    );
  }

  if (await isRateLimited(request, "api")) {
    return withCors(
      errorResponse(429, "rate_limited", "Too many requests. Try again in a minute."),
      request,
      METHODS
    );
  }

  return withCors(await handleRestRequest(path, request.nextUrl.searchParams), request, METHODS);
}

export function OPTIONS(request: NextRequest) {
  return withCors(new Response(null, { status: 204 }), request, METHODS);
}
