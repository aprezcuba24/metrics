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
          command: "node",
          args: ["/ABS/PATH/TO/METRICS/app/mcp/dist/index.js"],
          env: {
            METRICS_API_URL: baseUrl,
            METRICS_API_KEY: "mk_…",
          },
        },
      },
    },
    null,
    2,
  );
}

export function McpSetupDoc() {
  const apiUrl = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "");
  const configJson = buildMcpConfig(apiUrl);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-semibold tracking-tight">
          Cómo configurar el MCP
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          El MCP de métricas es un servidor local que Cursor usa para configurar
          un sitio (orígenes, objetivos, canales, mensajes y el script{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">mt.js</code>)
          sin entrar al panel. Se autentica con una clave de API; no uses tu
          contraseña.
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
              Copia el secreto <code className="rounded bg-muted px-1 py-0.5 text-xs">mk_…</code>{" "}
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
        <CardHeader>
          <CardTitle>2. Compilar el servidor MCP</CardTitle>
          <CardDescription>
            En la raíz del repositorio de métricas
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <pre className="overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed">
            <code>{`npm install
npm run build -w mcp`}</code>
          </pre>
          <p className="text-muted-foreground">
            El binario queda en{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              mcp/dist/index.js
            </code>
            . Necesitas Node 22+.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <div>
            <CardTitle>3. Registrar el MCP en Cursor</CardTitle>
            <CardDescription>
              Añade el servidor en tu configuración de MCP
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
              Sustituye{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                /ABS/PATH/TO/METRICS/app
              </code>{" "}
              por la ruta absoluta de este proyecto en tu máquina.
            </li>
            <li>
              Pon tu clave real en{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                METRICS_API_KEY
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

          <div className="space-y-2">
            <p className="font-medium">Variables</p>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              <li>
                <code className="rounded bg-muted px-1 py-0.5 text-xs text-foreground">
                  METRICS_API_URL
                </code>
                : URL pública de este entorno (panel, API y{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">
                  mt.js
                </code>
                ).
              </li>
              <li>
                <code className="rounded bg-muted px-1 py-0.5 text-xs text-foreground">
                  METRICS_API_KEY
                </code>
                : secreto{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs">
                  mk_…
                </code>{" "}
                creado en Configuración.
              </li>
            </ul>
            <p className="text-muted-foreground">
              Para API local:{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                METRICS_API_URL=http://localhost:3000
              </code>{" "}
              y una clave creada en el panel local.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>4. Usarlo desde un sitio</CardTitle>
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
    </div>
  );
}
