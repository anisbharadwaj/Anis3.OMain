import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/anis/Dashboard";

export const Route = createFileRoute("/")({
  component: Dashboard,
});
