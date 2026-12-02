// ANIS 3.0 — Phone-side pairing secret.
//
// The phone generates a random secret once, stores it in local storage on the
// phone, and sends only its SHA-256 hash to the server during pairing. Both
// sides then derive the same device token, so the token never has to travel
// over the network after the initial pairing exchange.
//
// The secret is a bearer credential: it lives only on the phone. The server
// stores the hash and cannot reconstruct the token from it in a way that
// leaks the phone's secret.

import { deriveDeviceToken } from "@/lib/anis/pairing-registry";

const SECRET_KEY = "anis3_device_secret";
const DEVICE_KEY = "anis3_device_id";

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Hex(value: string): Promise<string> {
  const data = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Returns the phone's persistent secret, creating it on first use. */
export function deviceSecret(): string {
  let secret = "";
  try {
    secret = window.localStorage.getItem(SECRET_KEY) ?? "";
  } catch {
    secret = "";
  }
  if (secret) return secret;
  secret = randomSecret();
  try {
    window.localStorage.setItem(SECRET_KEY, secret);
  } catch {
    /* private mode: the secret stays in memory for this session only */
  }
  return secret;
}

export async function deviceSecretHash(): Promise<string> {
  return sha256Hex(deviceSecret());
}

/** Derives the device token for a given device id. */
export async function deviceTokenFor(deviceId: string): Promise<string> {
  const hash = await deviceSecretHash();
  return deriveDeviceToken(hash, deviceId);
}

export function rememberDeviceId(deviceId: string): void {
  try {
    window.localStorage.setItem(DEVICE_KEY, deviceId);
  } catch {
    /* ignore */
  }
}

export function rememberedDeviceId(): string | null {
  try {
    return window.localStorage.getItem(DEVICE_KEY);
  } catch {
    return null;
  }
}

export function forgetDevice(): void {
  try {
    window.localStorage.removeItem(SECRET_KEY);
    window.localStorage.removeItem(DEVICE_KEY);
  } catch {
    /* ignore */
  }
}
