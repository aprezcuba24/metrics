import { BarChart3 } from "lucide-react";
import { Outlet } from "react-router-dom";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

export function AuthLayout() {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center bg-gradient-to-b from-muted/50 to-background p-4">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <BarChart3 className="size-5" />
        </div>
        <span className="text-lg font-semibold tracking-tight">Métricas</span>
      </div>
      <main className="w-full max-w-sm">
        <Outlet />
      </main>
    </div>
  );
}
