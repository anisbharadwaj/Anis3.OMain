// Deterministic action executor: parses a small command grammar, plans bridge
// actions, and executes them against the local bridge on 127.0.0.1:8770.
// Honesty rule: "[OK]" is only ever reported when the bridge itself returned
// success. No power actions (shutdown/restart/lock/sleep) are planned here.
// Supports filler words ("ok please open youtube") and chained commands
// ("open youtube and then open notepad", "type hello then press enter").
// Consent rule: normal work (apps, sites, typing, keys, window focus/close)
// runs freely on the owner's command; only system-state changes (opening
// Settings pages) need consent.

export interface ActuatorStep {
  action: string;
  params: Record<string, string>;
  say: string;
  needsConsent: boolean;
}

const BRIDGE_URL = "http://127.0.0.1:8770";
const PAIR_TIMEOUT_MS = 10_000;
const ACTION_TIMEOUT_MS = 30_000;
const MAX_STEPS = 10;

const APPS: Array<[RegExp, string]> = [
  [/^(notepad|note pad)$/, "notepad.exe"],
  [/^(calculator|calc)$/, "calc.exe"],
  [/^paint$/, "mspaint.exe"],
  [/^(explorer|file explorer)$/, "explorer.exe"],
  [/^task manager$/, "taskmgr.exe"],
  [/^(edge|msedge|microsoft edge)$/, "msedge.exe"],
  [/^(chrome|google chrome)$/, "chrome.exe"],
];

const SITES: Record<string, string> = {
  youtube: "https://www.youtube.com",
  google: "https://www.google.com",
  gmail: "https://mail.google.com",
  instagram: "https://www.instagram.com",
  whatsapp: "https://web.whatsapp.com",
  facebook: "https://www.facebook.com",
  github: "https://github.com",
  twitter: "https://x.com",
  x: "https://x.com",
};

const SETTINGS_PAGES: Record<string, string> = {
  settings: "",
  sound: "ms-settings:sound",
  audio: "ms-settings:sound",
  volume: "ms-settings:sound",
  display: "ms-settings:display",
  brightness: "ms-settings:display",
  bluetooth: "ms-settings:bluetooth",
  wifi: "ms-settings:network-wifi",
  network: "ms-settings:network",
  battery: "ms-settings:batterysaver",
  storage: "ms-settings:storagesense",
  apps: "ms-settings:appsfeatures",
  update: "ms-settings:windowsupdate",
  "windows update": "ms-settings:windowsupdate",
  personalization: "ms-settings:personalization",
  privacy: "ms-settings:privacy",
  mouse: "ms-settings:mousetouchpad",
  keyboard: "ms-settings:keyboard",
  camera: "ms-settings:camera",
  date: "ms-settings:dateandtime",
  "date and time": "ms-settings:dateandtime",
};

const FILLER_HEAD =
  /^(?:ok|okay|hey|hi|hello|anis|please|pls|now|kindly|can you|could you|would you|will you|you can|go ahead)\b[\s,.:!-]*/i;
const FILLER_TAIL = /[\s,.!?]*(?:please|pls|now|ok|okay|thanks|thank you)[.!?]*$/i;

function stripFillers(raw: string): string {
  let s = raw.trim();
  let prev = "";
  while (s !== prev && s.length > 0) {
    prev = s;
    s = s.replace(FILLER_HEAD, "").trim();
    s = s.replace(FILLER_TAIL, "").trim();
  }
  return s;
}

let sessionToken: string | null = null;

export function resetBridgeSession(): void {
  sessionToken = null;
}

interface BridgeResult {
  error?: string;
  message?: string;
}

interface BridgeResponse {
  ok: boolean;
  status: number;
  data: BridgeResult | null;
}

function keySequence(raw: string): string | null {
  let s = ` ${raw} `;
  s = s.replace(/\b(ctrl|control)\b/gi, "^");
  s = s.replace(/\balt\b/gi, "%");
  s = s.replace(/\bshift\b/gi, "+");
  s = s.replace(/\b(enter|return)\b/gi, "~");
  s = s.replace(/\b(esc|escape)\b/gi, "{ESC}");
  s = s.replace(/\btab\b/gi, "{TAB}");
  s = s.replace(/\s+/g, "");
  if (s.length === 0 || s.length > 20) return null;
  return s;
}

function planSingle(cleaned: string): ActuatorStep[] | null {
  const lower = cleaned.toLowerCase().replace(/[.!?]+$/, "");
  const steps: ActuatorStep[] = [];

  const siteMatch = /^(?:open|go to|visit)\s+([a-z0-9.]{3,30})$/.exec(lower);
  if (siteMatch) {
    const key = (siteMatch[1] ?? "").replace(/\.com$/, "");
    const url = SITES[key];
    if (url) {
      steps.push({
        action: "edge.open",
        params: { url },
        say: `Opening ${key} in Edge`,
        needsConsent: false,
      });
      return steps;
    }
  }

  const settingsMatch = /^(?:open|launch|start|show)\s+(?:the\s+)?(?:(.+?)\s+)?settings$/.exec(lower);
  if (settingsMatch) {
    const key = (settingsMatch[1] ?? "settings").trim().toLowerCase();
    const page = SETTINGS_PAGES[key];
    if (page !== undefined) {
      steps.push({
        action: "settings.open",
        params: { page },
        say: page ? `Opening ${key} settings` : "Opening Windows Settings",
        needsConsent: true,
      });
      return steps;
    }
  }

  const appMatch = /^(?:open|launch|start)\s+(?:the\s+)?(.{3,30})$/.exec(lower);
  if (appMatch) {
    const name = (appMatch[1] ?? "").trim();
    for (const [re, exe] of APPS) {
      if (re.test(name)) {
        steps.push({
          action: "app.launch",
          params: { target: exe },
          say: `Launching ${exe}`,
          needsConsent: false,
        });
        return steps;
      }
    }
  }

  const typeMatch = /^(?:type|write)\s+(.+)$/.exec(cleaned);
  if (typeMatch) {
    let text = (typeMatch[1] ?? "").trim();
    if (
      (text.startsWith('"') && text.endsWith('"') && text.length > 1) ||
      (text.startsWith("'") && text.endsWith("'") && text.length > 1)
    ) {
      text = text.slice(1, -1);
    }
    if (text.length > 0 && text.length <= 500) {
      steps.push({
        action: "input.type",
        params: { text },
        say: `Typing ${text.length} character(s) into the active window`,
        needsConsent: false,
      });
      return steps;
    }
  }

  const keyMatch = /^(?:press|hit)\s+(.{1,40})$/.exec(lower);
  if (keyMatch) {
    const seq = keySequence(keyMatch[1] ?? "");
    if (seq) {
      steps.push({
        action: "input.keys",
        params: { sequence: seq },
        say: "Pressing the requested keys",
        needsConsent: false,
      });
      return steps;
    }
  }

  if (/^(?:close|exit)\s+(?:the\s+)?(?:current\s+)?(?:window|app|application|program)$/.test(lower)) {
    steps.push({
      action: "window.close",
      params: {},
      say: "Closing the active window",
      needsConsent: false,
    });
    return steps;
  }

  const focusMatch = /^(?:focus|switch to)\s+(.{2,60})$/.exec(lower);
  if (focusMatch) {
    const title = (focusMatch[1] ?? "").trim();
    if (title) {
      steps.push({
        action: "window.focus",
        params: { title },
        say: `Focusing the window "${title}"`,
        needsConsent: false,
      });
      return steps;
    }
  }

  return steps.length > 0 ? steps : null;
}

export function planActions(input: string): ActuatorStep[] | null {
  const cleaned = stripFillers(input);
  if (!cleaned) return null;

  const segments = cleaned.split(/\s+(?:and then|then|and also|after that|and|also)\s+/i);
  if (segments.length > 1 && segments.length <= MAX_STEPS) {
    const all: ActuatorStep[] = [];
    let allPlanned = true;
    for (const seg of segments) {
      const steps = planSingle(stripFillers(seg));
      if (!steps) {
        allPlanned = false;
        break;
      }
      all.push(...steps);
    }
    if (allPlanned && all.length > 0) return all;
  }

  return planSingle(cleaned);
}

async function pairBridge(pairing: string): Promise<boolean> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), PAIR_TIMEOUT_MS);
    const res = await fetch(`${BRIDGE_URL}/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pairing_token: pairing }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return false;
    const data = (await res.json()) as { session_token?: string };
    sessionToken = data.session_token ?? null;
    return sessionToken !== null;
  } catch {
    sessionToken = null;
    return false;
  }
}

async function bridgeCall(step: ActuatorStep): Promise<BridgeResponse> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ACTION_TIMEOUT_MS);
    const res = await fetch(`${BRIDGE_URL}/action`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ANIS-Bridge-Token": sessionToken ?? "",
      },
      body: JSON.stringify({
        action: step.action,
        params: step.params,
        approved: step.needsConsent,
      }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    let data: BridgeResult | null = null;
    try {
      data = (await res.json()) as BridgeResult;
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

const STATUS_RE =
  /^(?:what(?:'s| is|s)\s+(?:open|running)|what\s+apps?(?:\s+are\s+open)?|open\s+apps?|running\s+apps?|list\s+(?:windows|apps)|show\s+(?:open\s+)?windows)$/i;

async function windowStatus(): Promise<string | null> {
  if (!sessionToken) {
    const pairing = process.env["ANIS_BRIDGE_PAIRING_TOKEN"] ?? "";
    if (!pairing) return null;
    if (!(await pairBridge(pairing))) return null;
  }
  const res = await bridgeCall({ action: "window.list.read", params: {}, say: "", needsConsent: false });
  const windows = res.data && typeof res.data === "object" && Array.isArray((res.data as { windows?: unknown }).windows)
    ? ((res.data as { windows: string[] }).windows as string[])
    : [];
  if (res.data && typeof res.data.error === "string") {
    return `[FAILED] I could not read the window list - ${res.data.error}`;
  }
  if (!res.ok || windows.length === 0) {
    return res.ok
      ? "[OK] No visible app windows right now."
      : "[FAILED] I could not read the window list from the bridge.";
  }
  return `[OK] ${windows.length} visible window(s): ${windows.slice(0, 25).join(", ")}`;
}

export async function tryAction(input: string): Promise<string | null> {
  if (STATUS_RE.test(input.trim())) {
    return await windowStatus();
  }

  const steps = planActions(input);
  if (!steps || steps.length === 0) return null;

  const pairing = process.env["ANIS_BRIDGE_PAIRING_TOKEN"] ?? "";
  if (!pairing) {
    return "[BRIDGE OFF] I can act on your PC only through the local bridge, and no ANIS_BRIDGE_PAIRING_TOKEN is set. Start ANIS with the launcher so the bridge and its token load together.";
  }

  const full = process.env["ANIS_ACTUATOR_FULL"] === "1";

  if (!sessionToken) {
    const paired = await pairBridge(pairing);
    if (!paired) {
      return "[BRIDGE OFF] I could not pair with the local bridge. It is not running or the pairing token does not match. Run the ANIS launcher, then ask me again.";
    }
  }

  for (const step of steps) {
    if (step.needsConsent && !full) {
      return `[CONSENT NEEDED] "${step.say}" changes system settings, so I need your permission first. Set ANIS_ACTUATOR_FULL=1 in .env once to give standing consent, then restart ANIS.`;
    }
    let res = await bridgeCall(step);
    if (!res.ok && (step.action === "input.type" || step.action === "input.keys")) {
      res = await bridgeCall(step);
    }
    if (!res.ok) {
      if (res.status === 401) {
        resetBridgeSession();
        return "[BRIDGE OFF] The bridge session expired. Ask me again and I will re-pair automatically.";
      }
      const detail =
        typeof res.data?.error === "string" ? res.data.error : `bridge unreachable (HTTP ${res.status})`;
      return `[FAILED] ${step.say} - ${detail}`;
    }
  }

  const done = steps.map((s) => s.say).join(" + ");
  return `[OK] ${done}`;
}
