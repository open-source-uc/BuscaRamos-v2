import type { Metadata } from "next";
import type { ReactNode } from "react";

import CopyBlock from "@/components/agents/CopyBlock";
import { MCP_URL, ROUTES } from "@/lib/routes";

export const metadata: Metadata = {
  title: "Conecta tu IA",
  description:
    "Conecta Claude, ChatGPT o tu editor a BuscaRamos para buscar ramos, leer reseñas y armar tu horario conversando.",
  alternates: { canonical: ROUTES.AGENTS },
};

const EXAMPLES = [
  "Busco un OFG de Artes en San Joaquín que tenga buenas reseñas y poca carga.",
  "¿Qué opinan los estudiantes de IIC2233? ¿Qué ramos necesito antes de tomarlo?",
  "Ármame un horario sin topes con IIC2133, IIC2413 y MAT1620.",
  "¿Qué me toca el tercer semestre de la malla de LICC?",
];

const cursorConfig = JSON.stringify({ mcpServers: { buscaramos: { url: MCP_URL } } }, null, 2);
const vsCodeConfig = JSON.stringify(
  { servers: { buscaramos: { type: "http", url: MCP_URL } } },
  null,
  2
);

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function ClientCard({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="border-border bg-background text-muted-foreground min-w-0 space-y-3 rounded-md border p-6 text-sm">
      <h3 className="text-foreground text-xl font-semibold">{name}</h3>
      {children}
    </div>
  );
}

const STEPS_CLASS = "list-decimal space-y-2 pl-5";

export default function AgentsPage() {
  return (
    <main className="mx-auto w-full max-w-6xl space-y-8 px-4 py-8">
      <header className="space-y-3">
        <h1 className="text-foreground text-3xl font-bold">Conecta tu IA a BuscaRamos</h1>
        <p className="text-muted-foreground max-w-3xl">
          Tu asistente de IA puede buscar ramos, leer reseñas y armarte un horario sin topes con los
          datos de BuscaRamos. Es gratis y no necesitas iniciar sesión, solo copia esta dirección:
        </p>
        <div className="max-w-xl">
          <CopyBlock text={MCP_URL} label="Copiar dirección" />
        </div>
      </header>

      <section className="border-border overflow-hidden rounded-md border">
        <div className="border-border border-b px-6 py-6">
          <h2 className="text-foreground text-2xl font-bold">¿Qué IA usas?</h2>
        </div>
        <div className="desktop:grid-cols-2 grid grid-cols-1 gap-6 p-6">
          <ClientCard name="Claude">
            <ol className={STEPS_CLASS}>
              <li>
                Entra a tus{" "}
                <ExternalLink href="https://claude.ai/customize/connectors">
                  conectores de Claude
                </ExternalLink>
                .
              </li>
              <li>Elige la opción para agregar un conector personalizado.</li>
              <li>Ponle BuscaRamos, pega la dirección y confirma.</li>
            </ol>
            <p>
              Si tu cuenta es de un plan Team o Enterprise, tendrás que pedirle a quien la
              administra que lo agregue.
            </p>
          </ClientCard>

          <ClientCard name="ChatGPT">
            <ol className={STEPS_CLASS}>
              <li>
                Desde el computador, entra a{" "}
                <ExternalLink href="https://chatgpt.com/plugins">
                  los plugins de ChatGPT
                </ExternalLink>
                .
              </li>
              <li>Aprieta el botón + y luego “Add custom MCP server”.</li>
              <li>Ponle BuscaRamos, pega la dirección y elige “No authentication”.</li>
              <li>Crea el plugin, instálalo y menciónalo con @ en tu chat.</li>
            </ol>
          </ClientCard>

          <ClientCard name="Claude Code">
            <p>Pega este comando en tu terminal:</p>
            <CopyBlock
              text={`claude mcp add --transport http buscaramos ${MCP_URL}`}
              label="Copiar comando"
            />
          </ClientCard>

          <ClientCard name="Cursor">
            <p>
              Agrega esto a <code>~/.cursor/mcp.json</code>:
            </p>
            <CopyBlock text={cursorConfig} label="Copiar configuración de Cursor" />
          </ClientCard>

          <ClientCard name="VS Code">
            <p>
              Agrega esto a <code>.vscode/mcp.json</code> en tu proyecto:
            </p>
            <CopyBlock text={vsCodeConfig} label="Copiar configuración de VS Code" />
          </ClientCard>

          <ClientCard name="¿Usas otra?">
            <p>
              Si tu app te deja agregar servidores MCP remotos, pega la misma dirección y elige HTTP
              si te pregunta por el tipo de conexión.
            </p>
          </ClientCard>
        </div>
      </section>

      <section className="border-border overflow-hidden rounded-md border">
        <div className="border-border border-b px-6 py-6">
          <h2 className="text-foreground text-2xl font-bold">Prueba preguntándole</h2>
        </div>
        <ul className="tablet:grid-cols-2 grid grid-cols-1 gap-4 p-6">
          {EXAMPLES.map((example) => (
            <li
              key={example}
              className="border-border bg-accent text-foreground rounded-md border p-4 text-sm"
            >
              “{example}”
            </li>
          ))}
        </ul>
      </section>

      <section className="text-muted-foreground max-w-3xl space-y-2 text-sm">
        <h2 className="text-foreground text-lg font-semibold">Antes de inscribir tus ramos</h2>
        <p>
          Las IA se equivocan, así que revisa los horarios y los cupos en{" "}
          <ExternalLink href="https://buscacursos.uc.cl/">Buscacursos</ExternalLink> antes de
          decidir.
        </p>
        <p>
          Tu IA podrá leer las reseñas, pero no verá quién las escribió ni podrá publicar, votar o
          cambiar nada por ti.
        </p>
      </section>
    </main>
  );
}
