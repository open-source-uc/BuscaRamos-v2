import { execSync } from "node:child_process";

import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

initOpenNextCloudflareForDev();

/**
 * Identificador único del deploy.
 *
 * Con esto Next agrega `?dpl=<id>` a los assets y compara el id del cliente
 * contra el del servidor en cada navegación: si no calzan (el usuario tiene una
 * pestaña del build anterior) hace una navegación dura en vez de pedir chunks
 * que ya no existen y morir con ChunkLoadError.
 *
 * Se usa el SHA del commit y no un timestamp porque Next carga esta config
 * varias veces durante un build; un valor distinto en cada carga dejaría el
 * HTML y el bundle desalineados y provocaría recargas infinitas.
 */
function resolveDeploymentId(): string | undefined {
  if (process.env.NEXT_DEPLOYMENT_ID) return process.env.NEXT_DEPLOYMENT_ID;

  try {
    const sha = execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
    return sha ? `git-${sha}` : undefined;
  } catch {
    // Sin repo git (o git no disponible) no hay id estable que usar.
    return undefined;
  }
}

const deploymentId = resolveDeploymentId();

const nextConfig: NextConfig = {
  typescript: { ignoreBuildErrors: true },
  deploymentId,
  // Desde Next 16.2 el cliente lee el id del deploy en este encabezado. Next lo
  // agrega solo, pero OpenNext (4.3.1) no lo pone en las páginas estáticas que
  // sirve desde su caché, y sin él cada navegación recarga la página completa.
  async headers() {
    if (!deploymentId) return [];
    return [
      {
        source: "/:path*",
        has: [{ type: "header", key: "rsc", value: "1" }],
        headers: [{ key: "x-nextjs-deployment-id", value: deploymentId }],
      },
    ];
  },
};

export default nextConfig;
