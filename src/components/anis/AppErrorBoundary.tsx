// ANIS 3.0 — App error boundary with self-healing. If any render error
// reaches this boundary, the owner gets a recovery screen with a real
// "Clear cache & reload" action instead of a dead page.
import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

const LIFE_STORAGE_PREFIX = "anis3_";

function clearAppCachesAndReload(): void {
  try {
    const doomed: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith(LIFE_STORAGE_PREFIX) || k.startsWith("anis-"))) doomed.push(k);
    }
    doomed.forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
  } catch {
    // storage unavailable — reload is still the right move
  }
  if ("caches" in window) {
    void caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .finally(() => window.location.reload());
  } else {
    window.location.reload();
  }
}

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[ANIS] App crashed:", error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0b0714] px-4 text-white">
          <div className="max-w-lg rounded-2xl border border-white/10 bg-black/40 p-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-violet-500/20 text-2xl">
              ◈
            </div>
            <h1 className="text-xl font-semibold">ANIS hit a problem and stopped safely</h1>
            <p className="mt-2 text-sm text-white/60">
              Your data is saved on this device. Usually this is an old cached copy of the app —
              clearing it and reloading fixes it.
            </p>
            <p className="mt-3 rounded-lg bg-white/5 p-3 text-left text-xs text-white/40">
              {this.state.error.message || String(this.state.error)}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                onClick={() => clearAppCachesAndReload()}
                className="rounded-lg bg-violet-500 px-4 py-2 text-sm font-medium text-white hover:bg-violet-400"
              >
                Clear cache &amp; reload
              </button>
              <button
                onClick={() => window.location.reload()}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm text-white/80 hover:bg-white/20"
              >
                Just reload
              </button>
            </div>
            <p className="mt-4 text-xs text-white/30">
              If this keeps happening after clearing, update the code:{" "}
              <span className="font-mono">git pull</span> then{" "}
              <span className="font-mono">npm install</span> then{" "}
              <span className="font-mono">npm run dev</span>.
            </p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
