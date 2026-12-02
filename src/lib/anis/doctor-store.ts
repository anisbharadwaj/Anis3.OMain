// ANIS 3.0 — Doctor result persistence. Stores only verification outcomes
// (status, model names, timestamps). Key values are NEVER written here —
// the key itself is held server-side via the gemini-brain edge function.

import type { DoctorStatus } from "@/lib/anis/api-doctor";

export interface DoctorRecord {
  providerId: string;
  status: DoctorStatus;
  models: string[];
  checkedAt: string;
  message: string;
}

const STORAGE_KEY = "anis3_doctor_results_v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function loadDoctorRecords(): Record<string, DoctorRecord> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, DoctorRecord>;
    const fresh: Record<string, DoctorRecord> = {};
    for (const [id, rec] of Object.entries(parsed)) {
      if (Date.now() - Date.parse(rec.checkedAt) < MAX_AGE_MS) fresh[id] = rec;
    }
    return fresh;
  } catch {
    return {};
  }
}

export function saveDoctorRecord(rec: DoctorRecord): void {
  try {
    const all = loadDoctorRecords();
    all[rec.providerId] = rec;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // storage unavailable (private mode) — results stay in memory for the session
  }
}

/** A provider is "online" only when a real validation call succeeded. */
export function doctorIsOnline(status: DoctorStatus): boolean {
  return (
    status === "AUTHENTICATION_VERIFIED" ||
    status === "MODEL_ACCESS_VERIFIED" ||
    status === "TEST_GENERATION_PASSED"
  );
}
