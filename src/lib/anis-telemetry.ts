import { useEffect, useState } from "react";

export interface SystemTelemetry {
  memoryPercent: number;
  batteryPercent: number;
  fps: number;
  cpuCores: number;
  deviceRam: string;
  network: string;
  power: string;
  timezone: string;
  clock: string;
}

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (type: string, listener: () => void) => void;
  removeEventListener: (type: string, listener: () => void) => void;
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DEFAULT_TELEMETRY: SystemTelemetry = {
  memoryPercent: 1,
  batteryPercent: 100,
  fps: 60,
  cpuCores: 8,
  deviceRam: "8 GB+",
  network: "4G",
  power: "CHARGING",
  timezone: "UTC",
  clock: "12:00:00 PM",
};

export function useSystemTelemetry(): SystemTelemetry {
  const [telemetry, setTelemetry] = useState<SystemTelemetry>(DEFAULT_TELEMETRY);

  useEffect(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { effectiveType?: string };
      getBattery?: () => Promise<BatteryManagerLike>;
    };
    const perf = performance as Performance & {
      memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
    };

    const readStatic = () => {
      const memPct =
        perf.memory && perf.memory.jsHeapSizeLimit > 0
          ? Math.max(1, Math.min(99, Math.round((perf.memory.usedJSHeapSize / perf.memory.jsHeapSizeLimit) * 100)))
          : 1;
      const cores = nav.hardwareConcurrency || 8;
      const ram = nav.deviceMemory ? `${nav.deviceMemory} GB+` : "8 GB+";
      const net = nav.connection?.effectiveType ? nav.connection.effectiveType.toUpperCase() : "4G";
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const clock = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });
      setTelemetry((prev) => ({
        ...prev,
        memoryPercent: memPct,
        cpuCores: cores,
        deviceRam: ram,
        network: net,
        timezone: tz,
        clock,
      }));
    };

    readStatic();
    const clockTimer = window.setInterval(readStatic, 1000);

    let batteryRef: BatteryManagerLike | null = null;
    const updateBattery = () => {
      if (!batteryRef) return;
      setTelemetry((prev) => ({
        ...prev,
        batteryPercent: Math.round(batteryRef!.level * 100),
        power: batteryRef!.charging ? "CHARGING" : "BATTERY",
      }));
    };
    if (typeof nav.getBattery === "function") {
      nav
        .getBattery()
        .then((b) => {
          batteryRef = b;
          updateBattery();
          b.addEventListener("levelchange", updateBattery);
          b.addEventListener("chargingchange", updateBattery);
        })
        .catch(() => {});
    }

    let frames = 0;
    let lastTs = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - lastTs >= 1000) {
        const currentFps = Math.min(120, Math.round((frames * 1000) / (now - lastTs)));
        setTelemetry((prev) => ({ ...prev, fps: currentFps }));
        frames = 0;
        lastTs = now;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.clearInterval(clockTimer);
      window.cancelAnimationFrame(rafId);
      if (batteryRef) {
        batteryRef.removeEventListener("levelchange", updateBattery);
        batteryRef.removeEventListener("chargingchange", updateBattery);
      }
    };
  }, []);

  return telemetry;
}

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = async (): Promise<"accepted" | "dismissed" | "manual"> => {
    if (!deferredPrompt) return "manual";
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome;
  };

  return { canNativeInstall: deferredPrompt !== null, installed, triggerInstall };
}