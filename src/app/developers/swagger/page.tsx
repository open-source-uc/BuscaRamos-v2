import type { Metadata } from "next";
import Link from "next/link";

import SwaggerLoader from "@/components/developers/SwaggerLoader";
import { OPENAPI_PATH, ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Swagger",
  description: "Prueba la API pública de BuscaRamos desde tu navegador.",
  alternates: { canonical: ROUTES.SWAGGER },
};

const LINK_CLASS = "text-primary underline underline-offset-4";

export default function SwaggerPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8">
      <header className="space-y-2">
        <h1 className="text-foreground text-3xl font-bold">Prueba la API</h1>
        <p className="text-muted-foreground">
          Elige una consulta, completa los parámetros y aprieta “Execute”. También puedes leer la{" "}
          <Link href={ROUTES.DEVELOPERS} className={LINK_CLASS}>
            documentación
          </Link>{" "}
          o descargar el{" "}
          <a href={OPENAPI_PATH} className={LINK_CLASS}>
            archivo OpenAPI
          </a>
          .
        </p>
      </header>
      {/* Swagger UI trae sus propios colores, pensados para fondo blanco */}
      <div className="border-border overflow-x-auto rounded-md border bg-white pb-6 text-black">
        <SwaggerLoader />
      </div>
    </main>
  );
}
