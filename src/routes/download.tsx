import { createFileRoute } from "@tanstack/react-router";
import { DownloadPanel } from "@/components/anis/panels/DownloadPanel";

function DownloadPage() {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <DownloadPanel />
    </div>
  );
}

export const Route = createFileRoute("/download")({
  component: DownloadPage,
});
