export const BASE_URL = "https://buscaramos.osuc.dev";

/** Endpoint MCP público (src/app/mcp/route.ts) */
export const MCP_URL = `${BASE_URL}/mcp`;

/** API REST pública (src/app/api/v1) */
export const API_PATH = "/api/v1";
export const API_URL = `${BASE_URL}${API_PATH}`;
export const OPENAPI_PATH = `${API_PATH}/openapi.json`;

export const ROUTES = {
  HOME: "/",
  CATALOG: "/catalog",
  REVIEWS: "/reviews",
  CURRICULUM: "/curriculum",
  SCHEDULE: "/schedule",
  CONTRIBUTORS: "/contributors",
  CHATBOTS: "/chatbots",
  DEVELOPERS: "/developers",
  SWAGGER: "/developers/swagger",
  ABOUT: "https://osuc.dev/about/",
  CONDUCT: "https://osuc.dev/conduct/",
  CONTACT: "mailto:coord@osuc.dev",
  HELP: "mailto:help@osuc.dev",
  PROFILE: "/profile",
  OSUC: "https://osuc.dev/",
} as const;

// Los <Link> a estas rutas usan prefetch={false}: la precarga de Next hace varias requests
// al Worker por cada link visible y agotaba el límite diario de Cloudflare (100.000).
export const HEADER_LINKS = [
  { label: "Catálogo", href: ROUTES.CATALOG },
  { label: "Reseñas", href: ROUTES.REVIEWS },
  { label: "Mallas", href: ROUTES.CURRICULUM },
  { label: "Horario", href: ROUTES.SCHEDULE },
  { label: "Chatbots", href: ROUTES.CHATBOTS },
  { label: "Contribuidores", href: ROUTES.CONTRIBUTORS },
];

export const FOOTER_SECTIONS = [
  {
    title: "Plataforma",
    links: [
      { label: "Inicio", href: ROUTES.HOME },
      { label: "Catálogo", href: ROUTES.CATALOG },
      { label: "Reseñas", href: ROUTES.REVIEWS },
      { label: "Contribuidores", href: ROUTES.CONTRIBUTORS },
      { label: "Chatbots", href: ROUTES.CHATBOTS },
      { label: "Para desarrolladores", href: ROUTES.DEVELOPERS },
    ],
  },
  {
    title: "Información OSUC",
    links: [
      { label: "Acerca de", href: ROUTES.ABOUT },
      { label: "Código de conducta", href: ROUTES.CONDUCT },
    ],
  },
  {
    title: "Soporte",
    links: [
      { label: "Contacto", href: ROUTES.CONTACT },
      { label: "Ayuda", href: ROUTES.HELP },
    ],
  },
];

export const DEVELOPER_SECTIONS = [
  {
    title: "Documentación",
    href: ROUTES.DEVELOPERS,
    description: "Aprende a usar los datos de BuscaRamos en tus proyectos.",
  },
  {
    title: "Swagger",
    href: ROUTES.SWAGGER,
    description: "Prueba la API desde tu navegador, sin escribir código.",
  },
  {
    title: "Servidor MCP",
    href: `${ROUTES.DEVELOPERS}#mcp`,
    description: "Conecta BuscaRamos a Claude Code, Cursor, VS Code o tu propio agente.",
  },
  {
    title: "Código fuente",
    href: "https://github.com/open-source-uc/BuscaRamos-v2",
    description: "Mira cómo está hecho BuscaRamos y ayúdanos a mejorarlo.",
  },
];

export const FAQ_SECTIONS = [
  {
    title: "Sobre las Áreas de Formación General",
    href: "https://formaciongeneral.uc.cl/sobre-la-formacion-general/#conoce-las-%c3%a1reas-formativas",
    description: "Conoce las áreas de formación general y cómo se relacionan con los cursos.",
  },
  {
    title: "Preguntas Frecuentes",
    href: "https://registrosacademicos.uc.cl/informacion-para-estudiantes/inscripcion-y-retiro-de-cursos/preguntas-frecuentes/",
    description: "Resuelve tus dudas sobre los cursos: inscripciones, retiros y más.",
  },
  {
    title: "Inscripción de Cursos",
    href: "https://registration9.uc.cl/StudentRegistrationSsb/ssb/registration",
    description: "Añade o elimina clases según tu horario asignado por banner.",
  },
  {
    title: "Buscacursos UC",
    href: "https://buscacursos.uc.cl/",
    description: "La fuente oficial de la universidad para revisar la programación académica.",
  },
];
