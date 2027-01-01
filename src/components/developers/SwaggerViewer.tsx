"use client";

import { useEffect, useRef } from "react";
import SwaggerUIBundle from "swagger-ui-dist/swagger-ui-es-bundle.js";
import "swagger-ui-dist/swagger-ui.css";

import { OPENAPI_PATH } from "@/lib/routes";

export default function SwaggerViewer() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    SwaggerUIBundle({
      domNode: containerRef.current,
      url: OPENAPI_PATH,
      deepLinking: true,
      tryItOutEnabled: true,
      defaultModelsExpandDepth: 0,
    });
  }, []);

  return <div ref={containerRef} />;
}
