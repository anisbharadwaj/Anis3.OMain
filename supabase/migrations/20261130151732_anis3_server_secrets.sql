/*
# Server-side secret storage for the Gemini API key

1. New Tables
- `server_secrets` — key/value store for server-only secrets (currently: the owner's Gemini API key).

2. Security
- RLS enabled. NO policies are created, so anon and authenticated roles can NEVER read it through the Data API.
- Only service_role (used by edge functions) is granted access. The browser cannot reach the key.

3. Notes
- Row keyed by name = 'gemini_api_key'.
*/

CREATE TABLE IF NOT EXISTS server_secrets (
  name text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE server_secrets ENABLE ROW LEVEL SECURITY;

GRANT ALL ON server_secrets TO service_role;