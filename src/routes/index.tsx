import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/anis/Dashboard";
import { AppErrorBoundary } from "@/components/anis/AppErrorBoundary";

export const Route = createFileRoute("/")({
  component: () => (
    <AppErrorBoundary>
      <Dashboard />
    </AppErrorBoundary>
  ),
});
