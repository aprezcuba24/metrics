import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCopyToClipboard } from "@/hooks/useCopyToClipboard";

interface SdkSnippetCardProps {
  publicKey?: string;
  apiUrl: string;
  loading: boolean;
}

function buildSnippet(publicKey: string, apiUrl: string): string {
  const baseUrl = (apiUrl || window.location.origin).replace(/\/+$/, "");
  return [
    "<script",
    `  src="${baseUrl}/mt.js"`,
    `  data-key="${publicKey}"`,
    `  data-api="${baseUrl}"`,
    "  defer",
    "></script>",
  ].join("\n");
}

export function SdkSnippetCard({
  publicKey,
  apiUrl,
  loading,
}: SdkSnippetCardProps) {
  const { copied, copy } = useCopyToClipboard();
  const snippet = publicKey ? buildSnippet(publicKey, apiUrl) : "";

  return (
    <Card className="md:col-span-2">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <CardTitle>Script web (mt.js)</CardTitle>
          <CardDescription>
            Incluye este fragmento en tu aplicación web para registrar visitas y
            conversiones
          </CardDescription>
        </div>
        {!loading && snippet && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => void copy(snippet)}
          >
            {copied ? (
              <>
                <Check className="mr-1.5 size-4 text-primary" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="mr-1.5 size-4" />
                Copiar
              </>
            )}
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-28 w-full" />
        ) : (
          snippet && (
            <pre className="overflow-x-auto rounded-md border bg-muted p-3 font-mono text-xs leading-relaxed">
              <code>{snippet}</code>
            </pre>
          )
        )}
      </CardContent>
    </Card>
  );
}
