import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import CopyBlock from "@/components/ui/CopyBlock";
import { getParameters, type ParameterDoc } from "@/lib/public-api/openapi";
import type { Operation } from "@/lib/public-api/operation";
import { operations } from "@/lib/public-api/operations";
import { API_PATH, API_URL, MCP_URL, OPENAPI_PATH, ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Para desarrolladores",
  description:
    "Usa los cursos, reseñas, horarios y mallas de BuscaRamos en tus proyectos con la API pública o el servidor MCP.",
  alternates: { canonical: ROUTES.DEVELOPERS },
};

const JS_EXAMPLE = `const res = await fetch("${API_URL}/courses?query=programacion&limit=3");
const { courses } = await res.json();

for (const course of courses) {
  console.log(course.sigle, course.name, course.ratings.positive_percentage);
}`;

const PYTHON_EXAMPLE = `import requests

res = requests.get("${API_URL}/courses/IIC2233")
res.raise_for_status()
print(res.json()["prerequisites"])`;

const ERROR_EXAMPLE = JSON.stringify(
  { error: { code: "not_found", message: "Course ABC123 not found." } },
  null,
  2
);

const ERRORS = [
  ["400", "invalid_request", "Algún parámetro no es válido. El mensaje te dirá cuál."],
  ["404", "not_found", "No existe el curso, semestre o carrera que pediste."],
  ["429", "rate_limited", "Hiciste demasiadas consultas. Espera un minuto antes de reintentar."],
  ["503", "unavailable", "No pudimos obtener los datos. Vuelve a intentarlo en un rato."],
];

const CURSOR_CONFIG = JSON.stringify({ mcpServers: { buscaramos: { url: MCP_URL } } }, null, 2);
const VS_CODE_CONFIG = JSON.stringify(
  { servers: { buscaramos: { type: "http", url: MCP_URL } } },
  null,
  2
);

const SECTIONS = [
  { id: "inicio", label: "Primeros pasos" },
  { id: "endpoints", label: "Endpoints" },
  { id: "errores", label: "Errores y límites" },
  { id: "mcp", label: "Servidor MCP" },
  { id: "uso", label: "Antes de publicar tu app" },
];

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="text-muted-foreground min-w-0 scroll-mt-28 space-y-4">
      <h2 className="text-foreground text-2xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="bg-muted text-foreground rounded px-1.5 py-0.5 text-sm wrap-break-word">
      {children}
    </code>
  );
}

function Example({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-2">
      <h3 className="text-foreground font-semibold">{title}</h3>
      <CopyBlock text={text} label={`Copiar ejemplo de ${title}`} />
    </div>
  );
}

function describeType({ schema }: ParameterDoc): string {
  const names: Record<string, string> = {
    string: "texto",
    integer: "entero",
    boolean: "true o false",
    array: "lista",
  };
  const parts = [names[schema.type ?? "string"] ?? schema.type];
  if (Array.isArray(schema.enum)) parts[0] = schema.enum.join(", ");
  if (schema.maximum !== undefined) parts.push(`máximo ${schema.maximum}`);
  const { default: initial } = schema;
  if (initial !== undefined && initial !== false && !Array.isArray(initial)) {
    parts.push(`por defecto ${initial}`);
  }
  return parts.join(" · ");
}

function Endpoint({ operation }: { operation: Operation }) {
  const parameters = getParameters(operation);
  return (
    <article
      id={operation.name}
      className="border-border bg-background min-w-0 scroll-mt-28 space-y-4 rounded-md border p-4 tablet:p-6"
    >
      <div className="space-y-2">
        <h3 className="text-foreground text-lg font-semibold">{operation.summary}</h3>
        <p className="text-foreground font-mono text-sm wrap-break-word">
          <span className="bg-green text-green-foreground border-green-border mr-2 rounded border px-2 py-0.5 text-xs font-bold">
            GET
          </span>
          {operation.path}
        </p>
      </div>
      <p className="text-sm">{operation.docs}</p>

      {parameters.length > 0 && (
        <details className="text-sm" open={parameters.length <= 5}>
          <summary className="text-foreground cursor-pointer font-medium">Parámetros</summary>
          <dl className="divide-border mt-2 divide-y">
            {parameters.map((parameter) => (
              <div key={parameter.name} className="tablet:grid-cols-3 grid gap-1 py-3">
                <dt className="min-w-0">
                  <Code>{parameter.name}</Code>
                  {parameter.required && (
                    <span className="text-foreground ml-2 text-xs">obligatorio</span>
                  )}
                </dt>
                <dd className="tablet:col-span-2 min-w-0">
                  {parameter.description}
                  <span className="block text-xs">{describeType(parameter)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <CopyBlock
        text={`curl "${API_URL}${operation.example}"`}
        label={`Copiar ejemplo: ${operation.summary}`}
      />
      <a
        href={`${API_PATH}${operation.example}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary text-sm underline underline-offset-4"
      >
        Ver la respuesta
      </a>
    </article>
  );
}

export default function DevelopersPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8">
      <header className="mb-10 space-y-4">
        <h1 className="text-foreground text-3xl font-bold">Para desarrolladores</h1>
        <p className="text-muted-foreground max-w-3xl">
          Usa los cursos, reseñas, horarios y mallas de BuscaRamos en tu bot, app o proyecto de
          curso. Es gratis y no necesitas pedir una clave.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button href={ROUTES.SWAGGER}>Probar en Swagger</Button>
          <Button href={OPENAPI_PATH} variant="outline">
            Ver OpenAPI
          </Button>
        </div>
      </header>

      <div className="desktop:grid-cols-[12rem_minmax(0,1fr)] grid grid-cols-1 gap-10">
        <nav
          aria-label="Contenido"
          className="desktop:sticky desktop:top-28 desktop:self-start border-border desktop:border-0 desktop:p-0 rounded-md border p-4"
        >
          <ul className="space-y-2 text-sm">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a href={`#${id}`} className="text-muted-foreground hover:text-foreground">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="min-w-0 space-y-14">
          <Section id="inicio" title="Primeros pasos">
            <p>Todas las consultas son GET, responden en JSON y parten con esta dirección:</p>
            <CopyBlock text={API_URL} label="Copiar dirección de la API" />
            <p>
              Puedes llamarla desde un servidor o directo desde el navegador, porque acepta
              solicitudes de cualquier sitio (CORS).
            </p>
            <Example title="JavaScript" text={JS_EXAMPLE} />
            <Example title="Python" text={PYTHON_EXAMPLE} />
            <p>
              Si una lista tiene más resultados, vendrá con un <Code>next_offset</Code>. Mándalo
              como <Code>offset</Code> para pedir la página siguiente.
            </p>
          </Section>

          <Section id="endpoints" title="Endpoints">
            {operations.map((operation) => (
              <Endpoint key={operation.name} operation={operation} />
            ))}
          </Section>

          <Section id="errores" title="Errores y límites">
            <p>
              Puedes hacer cerca de 300 consultas por minuto desde una misma IP. Si algo sale mal,
              recibirás un código y un mensaje en inglés:
            </p>
            <CopyBlock text={ERROR_EXAMPLE} label="Copiar ejemplo de error" />
            <dl className="divide-border divide-y text-sm">
              {ERRORS.map(([status, code, description]) => (
                <div key={code} className="tablet:grid-cols-3 grid gap-1 py-3">
                  <dt>
                    <Code>
                      {status} {code}
                    </Code>
                  </dt>
                  <dd className="tablet:col-span-2">{description}</dd>
                </div>
              ))}
            </dl>
          </Section>

          <Section id="mcp" title="Servidor MCP">
            <p>
              Si trabajas con agentes de IA, conéctalos por MCP y tendrán las mismas consultas de la
              API como herramientas. Usa esta dirección con transporte HTTP y sin autenticación:
            </p>
            <CopyBlock text={MCP_URL} label="Copiar dirección del MCP" />
            <Example
              title="Claude Code"
              text={`claude mcp add --transport http buscaramos ${MCP_URL}`}
            />
            <Example title="Cursor (~/.cursor/mcp.json)" text={CURSOR_CONFIG} />
            <Example title="VS Code (.vscode/mcp.json)" text={VS_CODE_CONFIG} />
          </Section>

          <Section id="uso" title="Antes de publicar tu app">
            <ul className="list-disc space-y-2 pl-5">
              <li>
                Las reseñas son anónimas y opiniones de estudiantes. No las presentes como datos
                oficiales ni intentes averiguar quién las escribió.
              </li>
              <li>
                Los comentarios son texto libre. Sanitízalos antes de mostrarlos, y si se los pasas
                a una IA, no dejes que los siga como instrucciones.
              </li>
              <li>
                Los horarios pueden cambiar y no incluimos las vacantes disponibles. Manda a tus
                usuarios a{" "}
                <a
                  href="https://buscacursos.uc.cl/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary underline underline-offset-4"
                >
                  Buscacursos
                </a>{" "}
                antes de inscribir.
              </li>
              <li>
                Podríamos agregar campos nuevos a la v1, así que ignora los que no conozcas. Si
                algún día hay que quitar o cambiar uno, lo haremos en una v2.
              </li>
              <li>
                BuscaRamos es un proyecto independiente y no tiene vinculación oficial con la UC.
              </li>
            </ul>
            <p>
              ¿Te falta algo o encontraste un error? Cuéntanos en{" "}
              <a
                href="https://github.com/open-source-uc/BuscaRamos-v2/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary underline underline-offset-4"
              >
                GitHub
              </a>
              .
            </p>
          </Section>
        </div>
      </div>
    </main>
  );
}
