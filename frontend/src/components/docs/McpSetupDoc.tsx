import { Link } from "react-router-dom";
import { CopyButton } from "@/components/ui/CopyButton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function buildMcpConfig(apiUrl: string): string {
  const baseUrl = (apiUrl || "https://r.vendelo360.app").replace(/\/+$/, "");
  return JSON.stringify(
    {
      mcpServers: {
        metrics: {
          url: `${baseUrl}/mcp`,
          headers: {
            "x-mt-api-key": "mk_…",
          },
        },
      },
    },
    null,
    2,
  );
}

const EVENT_PROMPT =
  "Quiero contar cuántas veces se comparte cada producto de este sitio. El evento se llama share e incluye el id, el tipo y el nombre del producto, y el medio si se conoce, por ejemplo whatsapp. Si el sitio aún no tiene métricas, configúralo primero. Revisa el código, añade la llamada donde ya se comparte un producto, sin duplicar si el evento ya se envía, y dime en qué archivo quedó.";

const FUNNEL_PROMPT =
  "Crea un embudo llamado «Registro» para el sitio https://tienda.ejemplo.com con estos pasos: ver la página de registro (`view_signup`), empezar el formulario (`start_signup`) y completar el alta (`signup`). Plazo de 7 días. Si el sitio aún no tiene métricas, configúralo primero. Después revisa el código, añade los eventos que falten con esos nombres exactos sin duplicar los que ya existan, y dime en qué archivo quedó cada paso.";

export function McpSetupDoc() {
  const apiUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
  const configJson = buildMcpConfig(apiUrl);
  const mcpUrl = `${apiUrl || "https://r.vendelo360.app"}/mcp`;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          Cómo configurar el MCP
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          El MCP de métricas está publicado en este servidor. Cursor se conecta
          por HTTP a{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">{mcpUrl}</code>{" "}
          con tu clave de API. No hace falta clonar el repositorio ni ejecutar
          nada en local.
        </p>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>1. Crear una clave de API</CardTitle>
          <CardDescription>
            En el panel, con tu sesión iniciada
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Abre{" "}
              <Link
                to="/settings"
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                Configuración
              </Link>
              .
            </li>
            <li>
              En <strong>Clave de API</strong>, escribe un nombre (por ejemplo{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                Cursor
              </code>
              ) y pulsa <strong>Crear clave</strong>.
            </li>
            <li>
              Copia el secreto{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">mk_…</code>{" "}
              de inmediato: solo se muestra una vez.
            </li>
          </ol>
          <p className="text-muted-foreground">
            Esa clave no es la clave pública del script. Si la pierdes, revócala
            y crea otra.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>2. Registrar el MCP en Cursor</CardTitle>
            <CardDescription>
              Servidor remoto con URL y cabecera de autenticación
            </CardDescription>
          </div>
          <CopyButton text={configJson} ariaLabel="Copiar configuración MCP" />
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed">
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              En Cursor, abre los ajustes de MCP (por ejemplo{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                Cursor Settings → MCP
              </code>{" "}
              o el fichero{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                mcp.json
              </code>
              ).
            </li>
            <li>
              Añade el servidor con la URL{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                {mcpUrl}
              </code>{" "}
              y tu clave en{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                x-mt-api-key
              </code>
              .
            </li>
            <li>
              Guarda y reinicia o recarga el servidor MCP si Cursor lo pide.
            </li>
          </ol>

          <pre className="overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed">
            <code>{configJson}</code>
          </pre>

          <p className="text-muted-foreground">
            Sustituye{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">mk_…</code>{" "}
            por el secreto que copiaste en Configuración. No hace falta instalar
            Node ni compilar nada en tu máquina.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>3. Usarlo desde un sitio</CardTitle>
          <CardDescription>
            En el repo del sitio que quieres medir
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed">
          <p className="text-muted-foreground">
            Abre el proyecto en Cursor (aunque aún no tenga métricas) y pide
            algo como:
          </p>
          <blockquote className="rounded-md border-l-2 border-primary/40 bg-muted/40 px-4 py-3 text-muted-foreground italic">
            Configura las métricas de este sitio. La URL es
            https://tienda.ejemplo.com. Publícalo en Instagram (audiencia
            12000) con el mensaje «Rebajas de diciembre» y dame el enlace y el
            script.
          </blockquote>
          <p className="text-muted-foreground">
            El agente llama a{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              configure_site
            </code>
            , recibe el snippet y las instrucciones de instalación, e inserta
            el script en el HTML. Una segunda llamada no duplica origen,
            objetivo, canal ni mensaje.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>4. Registrar un evento</CardTitle>
            <CardDescription>
              Contar una acción del sitio, por ejemplo compartir un producto
            </CardDescription>
          </div>
          <CopyButton text={EVENT_PROMPT} ariaLabel="Copiar prompt de evento" />
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed">
          <p className="text-muted-foreground">
            Un evento no se da de alta en el panel: el sitio lo envía cuando
            ocurre la acción. Las acciones usan{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              mt.event
            </code>{" "}
            y no suman conversiones. Las conversiones usan{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              mt.track
            </code>
            . Para saber cuántas veces se comparte cada producto, el evento
            lleva el producto. El conteo se ve en el reporte del objetivo. No
            hace falta crear un embudo.
          </p>
          <p className="text-muted-foreground">
            En el repo del sitio, pide algo como:
          </p>
          <blockquote className="rounded-md border-l-2 border-primary/40 bg-muted/40 px-4 py-3 text-muted-foreground italic">
            {EVENT_PROMPT}
          </blockquote>
          <p className="text-muted-foreground">
            El agente llama a{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              explain_event
            </code>
            , recibe el ejemplo de código y lo añade donde ya se comparte el
            producto. El MCP no envía el evento.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>5. Crear un embudo</CardTitle>
            <CardDescription>
              Una secuencia de eventos de un objetivo de tipo aplicación
            </CardDescription>
          </div>
          <CopyButton text={FUNNEL_PROMPT} ariaLabel="Copiar prompt de embudo" />
        </CardHeader>
        <CardContent className="space-y-3 text-sm leading-relaxed">
          <p className="text-muted-foreground">
            El sitio tiene que tener métricas. Si aún no las tiene, el mismo
            pedido puede pedir que se configuren primero. Un embudo admite de
            2 a 8 pasos, un plazo de 1, 7 o 30 días y como máximo 5 por
            objetivo, incluida la plantilla de venta. No se borra: se
            desactiva.
          </p>
          <p className="text-muted-foreground">
            En el repo del sitio, pide algo como:
          </p>
          <blockquote className="rounded-md border-l-2 border-primary/40 bg-muted/40 px-4 py-3 text-muted-foreground italic">
            {FUNNEL_PROMPT}
          </blockquote>
          <p className="text-muted-foreground">
            El agente lista el objetivo y sus embudos con{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              list_goals
            </code>{" "}
            y{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              list_funnels
            </code>
            , crea el embudo con{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              create_funnel
            </code>{" "}
            y, si algún evento aún no se envía, añade la llamada en el código
            con el nombre exacto del paso. Crear el embudo no envía eventos.
            El resultado se ve en el reporte del objetivo.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
