// ANIS 3.0 — Multi-provider API Key Manager catalog + API Doctor workflow.
// Keys are verified against the real provider. A format check is never
// treated as proof of validity. A valid key is not the same as an
// available model, remaining quota, or successful generation.

export type DoctorStatus =
  | "NOT_CONFIGURED"
  | "FORMAT_CHECK_PASSED"
  | "AUTHENTICATION_VERIFIED"
  | "MODEL_ACCESS_VERIFIED"
  | "TEST_GENERATION_PASSED"
  | "RATE_LIMITED"
  | "QUOTA_EXHAUSTED"
  | "BILLING_REQUIRED"
  | "PROVIDER_UNAVAILABLE"
  | "INVALID_KEY"
  | "PERMISSION_DENIED"
  | "NOT_TESTED";

export type PriceClassification =
  "FREE_TIER" | "TRIAL_LIMITED" | "CREDIT_BASED" | "PAID" | "PRICE_NOT_VERIFIED";

export interface ProviderCatalogEntry {
  id: string;
  label: string;
  officialKeyUrl: string;
  docsUrl?: string;
  availabilityNote: string;
  priceClassification: PriceClassification;
  requiresKey: boolean;
}

export const PROVIDER_CATALOG: ProviderCatalogEntry[] = [
  {
    id: "ollama",
    label: "Ollama (local)",
    officialKeyUrl: "",
    docsUrl: "https://docs.ollama.com/windows",
    availabilityNote:
      "Local calls to http://127.0.0.1:11434 use installed local models and do not need a cloud API key.",
    priceClassification: "FREE_TIER",
    requiresKey: false,
  },
  {
    id: "gemini",
    label: "Google Gemini",
    officialKeyUrl: "https://aistudio.google.com/api-keys",
    docsUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    availabilityNote:
      "Google AI Studio offers a free tier for selected models with quota/model restrictions. Free-tier terms may permit submitted content to be used to improve Google products. Do not assume unlimited usage.",
    priceClassification: "FREE_TIER",
    requiresKey: true,
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    officialKeyUrl: "https://openrouter.ai/settings/keys",
    docsUrl: "https://openrouter.ai/collections/free-models/",
    availabilityNote:
      "Free model variants are available and rate-limited. Free model availability, limits and model IDs can change.",
    priceClassification: "PRICE_NOT_VERIFIED",
    requiresKey: true,
  },
  {
    id: "groq",
    label: "Groq",
    officialKeyUrl: "https://console.groq.com/keys",
    docsUrl: "https://console.groq.com/docs/rate-limits",
    availabilityNote:
      "Use the account's current developer/rate-limit dashboard. Never assume every model is free.",
    priceClassification: "PRICE_NOT_VERIFIED",
    requiresKey: true,
  },
  {
    id: "cohere",
    label: "Cohere",
    officialKeyUrl: "https://dashboard.cohere.com/api-keys",
    docsUrl: "https://docs.cohere.com/v2/docs/cohere-faqs",
    availabilityNote:
      "Evaluation/trial keys are free but limited; official docs state a trial limit of 1,000 API calls per month with endpoint-specific rate limits.",
    priceClassification: "TRIAL_LIMITED",
    requiresKey: true,
  },
  {
    id: "cloudflare",
    label: "Cloudflare Workers AI",
    officialKeyUrl: "https://dash.cloudflare.com/",
    docsUrl: "https://developers.cloudflare.com/workers-ai/platform/pricing/",
    availabilityNote:
      "Workers AI documents a free allocation of 10,000 Neurons per day; certain models/features require paid billing or credits.",
    priceClassification: "CREDIT_BASED",
    requiresKey: true,
  },
  {
    id: "huggingface",
    label: "Hugging Face (optional)",
    officialKeyUrl: "https://huggingface.co/settings/tokens",
    docsUrl: "https://huggingface.co/docs/hub/en/security-tokens",
    availabilityNote:
      "A Hub access token is not a guarantee of free hosted inference. Check the actual current account pricing before labelling this a free inference API.",
    priceClassification: "PRICE_NOT_VERIFIED",
    requiresKey: true,
  },
  {
    id: "mistral",
    label: "Mistral (optional)",
    officialKeyUrl: "https://console.mistral.ai/api-keys/",
    docsUrl: "https://docs.mistral.ai/",
    availabilityNote:
      "Do not assume a free chat plan means API inference is free. Read the current API pricing before enabling.",
    priceClassification: "PRICE_NOT_VERIFIED",
    requiresKey: true,
  },
];

export function catalogEntry(providerId: string): ProviderCatalogEntry | undefined {
  return PROVIDER_CATALOG.find((p) => p.id === providerId);
}

// ---------------------------------------------------------------------------
// Format checks — local shape validation only, never proof of validity.
// ---------------------------------------------------------------------------

const FORMAT_RULES: Record<string, { minLength: number; pattern?: RegExp; hint: string }> = {
  gemini: {
    minLength: 20,
    pattern: /^[A-Za-z0-9_.-]+$/,
    hint: "Google AI Studio keys are alphanumeric strings (classic AIza... or newer AQ.... format with dots).",
  },
  openrouter: {
    minLength: 20,
    pattern: /^sk-or-[A-Za-z0-9\-_]+$/,
    hint: "OpenRouter keys start with sk-or-.",
  },
  groq: { minLength: 20, pattern: /^gsk_[A-Za-z0-9]+$/, hint: "Groq keys start with gsk_." },
  cohere: {
    minLength: 20,
    pattern: /^[A-Za-z0-9]+$/,
    hint: "Cohere keys are alphanumeric strings.",
  },
  cloudflare: {
    minLength: 20,
    pattern: /^[A-Za-z0-9_-]+$/,
    hint: "Cloudflare API tokens are alphanumeric strings.",
  },
  mistral: { minLength: 16, hint: "Mistral keys are at least 16 characters." },
  huggingface: {
    minLength: 20,
    pattern: /^hf_[A-Za-z0-9]+$/,
    hint: "Hugging Face tokens start with hf_.",
  },
};

export interface FormatCheckResult {
  ok: boolean;
  reason?: string;
}

export function checkKeyFormat(providerId: string, key: string): FormatCheckResult {
  const trimmed = key.trim();
  if (trimmed.length === 0) return { ok: false, reason: "Key is empty." };
  const rule = FORMAT_RULES[providerId];
  if (!rule) return { ok: true };
  if (trimmed.length < rule.minLength)
    return { ok: false, reason: `Key looks too short for ${providerId}. ${rule.hint}` };
  if (rule.pattern && !rule.pattern.test(trimmed)) {
    return { ok: false, reason: `Key shape does not match ${providerId}. ${rule.hint}` };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Doctor pipeline
// ---------------------------------------------------------------------------

export interface DoctorProbe {
  (
    providerId: string,
    key: string,
  ): Promise<{
    httpStatus: number;
    providerMessage: string;
  }>;
}

export interface DoctorOutcome {
  providerId: string;
  status: DoctorStatus;
  models: string[];
  checkedAt: string;
  message: string;
}

export function statusFromProbe(
  httpStatus: number,
  providerMessage: string,
): { status: DoctorStatus; message: string } {
  if (httpStatus === 401)
    return {
      status: "INVALID_KEY",
      message: "The provider rejected this key (authentication failed).",
    };
  if (httpStatus === 403) {
    return /permission|denied|not allowed/i.test(providerMessage)
      ? {
          status: "PERMISSION_DENIED",
          message: "The key is valid but lacks permission for this resource.",
        }
      : { status: "INVALID_KEY", message: "The provider rejected this key." };
  }
  if (httpStatus === 402)
    return {
      status: "BILLING_REQUIRED",
      message: "This provider account requires billing before use.",
    };
  if (httpStatus === 404)
    return {
      status: "MODEL_ACCESS_VERIFIED",
      message: "Key authenticated; the requested model was not found.",
    };
  if (httpStatus === 429) {
    return /quota|exhaust|credit|billing/i.test(providerMessage)
      ? { status: "QUOTA_EXHAUSTED", message: "The key is valid but its quota is exhausted." }
      : { status: "RATE_LIMITED", message: "The key is valid but currently rate limited." };
  }
  if (httpStatus >= 500)
    return {
      status: "PROVIDER_UNAVAILABLE",
      message: "The provider reported a server-side problem.",
    };
  if (httpStatus >= 200 && httpStatus < 300) {
    return {
      status: "AUTHENTICATION_VERIFIED",
      message: "Key authenticated successfully against the provider.",
    };
  }
  return {
    status: "PROVIDER_UNAVAILABLE",
    message: `Unexpected provider response (${httpStatus}).`,
  };
}

/**
 * Run the doctor for one provider/key:
 *   1. local format check (never logged)
 *   2. real validation request against the provider via `probe`
 *   3. distinguish auth / model access / quota / rate limit / billing / outage
 * Model listing and test generation are separate, quota-consuming steps that
 * the owner triggers explicitly.
 */
export async function runDoctor(
  providerId: string,
  key: string,
  probe: DoctorProbe,
): Promise<DoctorOutcome> {
  const format = checkKeyFormat(providerId, key);
  if (!format.ok) {
    return {
      providerId,
      status: "INVALID_KEY",
      models: [],
      checkedAt: new Date().toISOString(),
      message: format.reason ?? "Format check failed.",
    };
  }
  try {
    const probeResult = await probe(providerId, key);
    const mapped = statusFromProbe(probeResult.httpStatus, probeResult.providerMessage);
    return {
      providerId,
      status: mapped.status,
      models: [],
      checkedAt: new Date().toISOString(),
      message: mapped.message,
    };
  } catch (err) {
    return {
      providerId,
      status: "PROVIDER_UNAVAILABLE",
      models: [],
      checkedAt: new Date().toISOString(),
      message: err instanceof Error ? err.message : "Network error while contacting the provider.",
    };
  }
}

// ---------------------------------------------------------------------------
// Server-side probes — one real validation request per provider. These run on
// the trusted server (same-origin /api/doctor route), never in the browser.
// ---------------------------------------------------------------------------

export interface ProviderProbeDefinition {
  url: string;
  headers: (key: string) => Record<string, string>;
  /** Extract usable model names from a successful provider response. */
  parseModels: (data: unknown) => string[];
}

function nameList(data: unknown, path: string[]): string[] {
  let cur: unknown = data;
  for (const key of path) {
    if (typeof cur !== "object" || cur === null) return [];
    cur = (cur as Record<string, unknown>)[key];
  }
  if (!Array.isArray(cur)) return [];
  return cur
    .map((m) =>
      typeof m === "string"
        ? m
        : typeof (m as Record<string, unknown>)?.name === "string"
          ? ((m as Record<string, unknown>).name as string)
          : typeof (m as Record<string, unknown>)?.id === "string"
            ? ((m as Record<string, unknown>).id as string)
            : "",
    )
    .filter(Boolean);
}

export const PROVIDER_PROBES: Record<string, ProviderProbeDefinition> = {
  gemini: {
    url: "https://generativelanguage.googleapis.com/v1beta/models",
    headers: (key) => ({ "x-goog-api-key": key }),
    parseModels: (d) =>
      nameList(d, ["models"])
        .map((n) => n.replace(/^models\//, ""))
        .filter((n) => n.includes("gemini")),
  },
  openrouter: {
    // Dedicated key-inspection endpoint: 200 only for a valid key.
    url: "https://openrouter.ai/api/v1/key",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: () => [],
  },
  groq: {
    url: "https://api.groq.com/openai/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: (d) => nameList(d, ["data"]),
  },
  cohere: {
    url: "https://api.cohere.com/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: (d) => nameList(d, ["models"]),
  },
  mistral: {
    url: "https://api.mistral.ai/v1/models",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: (d) => nameList(d, ["data"]),
  },
  huggingface: {
    url: "https://huggingface.co/api/whoami-v2",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: () => [],
  },
  // Cloudflare tokens are verified against the account-free token endpoint;
  // model listing needs an account id, which the owner can add later.
  cloudflare: {
    url: "https://api.cloudflare.com/client/v4/user/tokens/verify",
    headers: (key) => ({ Authorization: `Bearer ${key}` }),
    parseModels: () => [],
  },
};

/** Full status vocabulary for UI display, with honest explanations. */
export const DOCTOR_STATUS_HELP: Record<DoctorStatus, string> = {
  NOT_CONFIGURED: "No key has been added for this provider yet.",
  FORMAT_CHECK_PASSED:
    "The key's shape matches the provider's format. This is NOT proof the key works.",
  AUTHENTICATION_VERIFIED: "The provider accepted this key in a real validation call.",
  MODEL_ACCESS_VERIFIED: "The key works and at least one model is confirmed accessible.",
  TEST_GENERATION_PASSED: "A small real generation succeeded with this key and model.",
  RATE_LIMITED: "The key works but is temporarily rate limited. Retry later.",
  QUOTA_EXHAUSTED: "The key works but its free quota/credits are exhausted.",
  BILLING_REQUIRED: "The provider account needs billing enabled for this endpoint.",
  PROVIDER_UNAVAILABLE: "The provider could not be reached or reported an outage.",
  INVALID_KEY: "The provider rejected this key.",
  PERMISSION_DENIED: "The key is valid but not allowed to use this resource/model.",
  NOT_TESTED: "This provider has not been tested yet.",
};
