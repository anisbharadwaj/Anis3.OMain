import { AppErrorBoundary } from "@/components/anis/AppErrorBoundary";
import { Dashboard } from "@/components/anis/Dashboard";

export default function App() {
  return (
    <AppErrorBoundary>
      <Dashboard />
    </AppErrorBoundary>
  );
}
