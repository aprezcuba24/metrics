import { McpSetupDoc } from "@/components/docs/McpSetupDoc";
import { PageHeader } from "@/components/ui/PageHeader";

export function DocsPage() {
  return (
    <>
      <PageHeader
        title="Documentación"
        description="Guías para integrar y operar métricas."
      />
      <McpSetupDoc />
    </>
  );
}
