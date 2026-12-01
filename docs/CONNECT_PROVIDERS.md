# Connecting your providers to ANIS 3.0 (owner guide)

ANIS never fabricates, guesses, or stores a key in the repo. You enter keys yourself; ANIS verifies them against the real provider before use.

## 1. Ollama (local, no key needed)

Your setup is already confirmed working:

- Client `0.40.17`, server already running on port 11434 (the `bind:` error in PowerShell means an Ollama instance is already listening — that is why `Invoke-RestMethod http://127.0.0.1:11434/api/tags` returns your models).
- Models detected: `qwen3:4b` (2.5 GB), `llama3.2:3b` (2.0 GB), `qwen2.5:7b` (4.7 GB).

ANIS uses Ollama by default (`enabledProviders` includes `"ollama"`), so chat can run fully locally with no cloud key.

Verify on your laptop:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\TEST_ANIS_OLLAMA.ps1 -TestModel qwen3:4b
```

Notes:

- Do not run `ollama serve` again — one server is already running. The bind error is harmless.
- If ANIS reports Ollama unreachable, open the Ollama Windows app once, then re-test.
- `qwen3:4b` is the suggested default for low-resource laptops; benchmark `qwen2.5:7b` before using it for coding/reasoning tasks.

## 2. Gemini (owner-supplied key)

Google now issues two key shapes from AI Studio: classic `AIza...` keys and newer `AQ....` keys containing dots. The ANIS API Doctor accepts both shapes at the format stage; only a real validation call marks a provider verified.

Steps:

1. Set the two Edge Function secrets once (Supabase dashboard → Edge Functions → `gemini-brain` → secrets):
   - `ANIS_OWNER_TOKEN` — a private string only you know; ANIS sends it in the `x-anis-owner-token` header.
   - `ANIS_ALLOWED_ORIGINS` — comma-separated list of the origins allowed to call the function (e.g. your Lovable/preview/production URLs; never `*`).
2. Open ANIS → Settings → Providers & API Doctor → Google Gemini.
3. Click the official link, create the key in **your own** Google account.
4. Paste the key in ANIS and run **Verify key**. The key goes to the `gemini-brain` Edge Function with your owner token, is stored server-side in Supabase, and is sent upstream in the `x-goog-api-key` header — never in a URL.
5. Enable the Gemini provider in the router when you want cloud chat; until then Ollama handles everything.

## Security rules (already enforced in code)

- No key is ever committed, logged, or stored in browser storage.
- Key management requires the owner token on every call.
- Cloud providers stay disabled until a key passes real validation **and** you enable the provider.
- If a key is ever pasted into a chat, email, or screenshot, treat it as exposed: delete it at the provider page and create a new one.
