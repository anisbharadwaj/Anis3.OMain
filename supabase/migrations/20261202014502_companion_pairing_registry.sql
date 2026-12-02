/*
# Companion pairing registry (server-side, cross-device)

1. Plain-English explanation
   Today the ANIS phone companion and the desktop panel each keep pairing
   state in their own browser tab's memory, so a phone and a PC can never
   actually pair. This migration moves pairing into the database so both
   devices share one registry: pairing codes, paired devices, and remote
   approval-gated requests.

2. New Tables
   - `pairing_codes`: single-use, short-lived pairing codes generated
     server-side with cryptography (never Math.random). Tracks attempts so
     brute force is rate-limited.
     - `code` (text, primary key): the 6-digit code shown on desktop.
     - `created_at`, `expires_at`, `consumed`, `attempts`.
   - `companion_devices`: one row per phone. Created when a code is
     submitted, stays PENDING_CONFIRMATION until the desktop owner confirms.
     - `id` (uuid, primary key)
     - `device_name` (text)
     - `state` (text): PENDING_CONFIRMATION | PAIRED | REVOKED | EXPIRED
     - `device_token` (text, not null): secret session token issued to the
       phone; heartbeat and remote requests must present it.
     - `paired_at`, `last_seen_at`, `expires_at`, `granted_scopes`, `created_at`.
   - `remote_requests`: instructions sent from a paired phone.
     - `id` (uuid, primary key)
     - `device_id` (uuid, FK to companion_devices, ON DELETE CASCADE)
     - `instruction` (text)
     - `state` (text): AWAITING_DESKTOP_APPROVAL | APPROVED | DENIED | EXECUTED | FAILED
     - `requires_approval` (boolean, default true — every remote request is
       approval-gated on the desktop; no regex decides permissions)
     - `created_at`, `decided_at`.

3. Security
   - RLS is ENABLED on all three tables. No anon/authenticated policies are
     created, so the browser cannot touch these tables directly. All reads
     and writes go through the trusted server route using the service role
     (server-side authorization boundary).
   - GRANT to service_role only (SELECT/INSERT/UPDATE/DELETE as used).
   - No secrets, passwords, or reusable keys are stored in the QR or codes.

4. Important notes
   - Pairing codes expire after 5 minutes and are single-use; after 5 failed
     attempts a code is blocked.
   - Device sessions expire after 24 hours and must be re-paired.
*/

CREATE TABLE IF NOT EXISTS pairing_codes (
  code text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  consumed boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS companion_devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_name text NOT NULL,
  state text NOT NULL DEFAULT 'PENDING_CONFIRMATION',
  device_token text NOT NULL DEFAULT md5(random()::text || clock_timestamp()::text),
  paired_at timestamptz,
  last_seen_at timestamptz,
  expires_at timestamptz,
  granted_scopes text[] NOT NULL DEFAULT '{task.request,status.read,remote.stop}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS remote_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES companion_devices(id) ON DELETE CASCADE,
  instruction text NOT NULL,
  state text NOT NULL DEFAULT 'AWAITING_DESKTOP_APPROVAL',
  requires_approval boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_remote_requests_device ON remote_requests(device_id, created_at);
CREATE INDEX IF NOT EXISTS idx_companion_devices_state ON companion_devices(state);

ALTER TABLE pairing_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE companion_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE remote_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON pairing_codes TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON companion_devices TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON remote_requests TO service_role;
