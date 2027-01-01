"use client";

import dynamic from "next/dynamic";

// Swagger UI pesa más de 1 MB: se carga solo en esta página y solo en el
// navegador, para que no quede dentro del bundle del worker.
const SwaggerViewer = dynamic(() => import("@/components/developers/SwaggerViewer"), {
  ssr: false,
  loading: () => <p className="text-muted-foreground p-6">Cargando Swagger...</p>,
});

export default function SwaggerLoader() {
  return <SwaggerViewer />;
}
