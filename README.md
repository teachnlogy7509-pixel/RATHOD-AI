# RATHOD AI

A mobile-first Hindi and English AI chat app. Guests can use temporary text chat. Sign in for media, memory and saved chats. Provider credentials are exclusively server-side in Supabase Edge Function secrets.

## Build and run

Use Node 22+ and Bash. Run `npm run build`, `npm test` and `npm run validate`. The build generates `worker/index.js` and the Edge Function's `service.js`. The Worker serves the page and forwards authenticated requests to the fixed Supabase Edge Function. `npm run dev` serves the app locally and uses the configured Supabase project. Tests mock all external services.

## Configure Supabase

- Configure Supabase Auth and apply the existing SQL migrations in chronological order on a new project. The original project already has the usage and recall RPCs. Use only the public/publishable project key in the frontend configuration.
- Deploy `supabase/functions/rathod-ai/index.ts` with its generated `service.js`. Member requests validate access tokens through Auth. Guest requests are restricted to quota-limited text. It does not accept caller-supplied provider keys or URLs. JWT verification in the function is performed by the Auth API (including current asymmetric signing keys); platform legacy JWT verification may be disabled for this function only.
- In Supabase Dashboard → Edge Functions → Secrets, configure eligible existing providers as needed. Each value is confidential. Never commit a real key, service-role key, or secret file.
  - `GEMINI_API_KEY` — Gemini Flash, attachments, RATHOD 5.6
  - `GROQ_API_KEY` — Groq, RATHOD 3
  - `OPENROUTER_API_KEY` — OpenRouter free router, RATHOD 3.6
  - `CF_ACCOUNT_ID`, `CF_AI_TOKEN` — optional configured Workers AI models and FLUX/Whisper
  - `YOUTUBE_API_KEY` — optional YouTube Data API metadata; public metadata fallback without it
- Use only accounts and credentials authorized for this deployment and the provider's usage limits, eligibility, and billing terms. No account provisioning, payments or top-ups occur in RATHOD AI. A provider key might have paid billing attached; provider costs and plan limits are separate from app quotas. The personal-only Cerebras trial is not used as a shared public service.
- Configure the provider's own rate limits/budgets for public deployment. Login and per-member quotas alone are not organization-wide abuse prevention.

## Models, usage, and privacy

Auto and RATHOD 5.6 text try configured Gemini, Groq, then OpenRouter. Auto may use configured Cloudflare models if these fail. RATHOD 3/3.6 remain provider-specific. Attachments up to 4 MiB go to Gemini; RATHOD Voice supports Cloudflare audio transcription. Settings reports available provider names, never secret values.

Guest text uses rathod_guest_reserve with 30 calls per browser daily, 150 weekly and 150 daily across guests. Browser IDs reset when storage is cleared. Other features require login. The existing per-member database RPC reserves quota atomically before an external request, preventing concurrent quota bypass. Chats and video metadata requests share 30 daily / 150 weekly slots, images have 3 daily slots; provider failures may consume a reserved slot. All periods use Asia/Kolkata. Public metadata may be incomplete. No private video access.

Posters use local Canvas rendering after the signed-in quota check. AI Illustration uses a text model for drawing an original vector image. Saved chats include prompts and answers, not attachments. Memory is opt-in; selected excerpts from the ten newest other chats may go to the selected provider and text fallback providers. 150 individual messages are allowed per thread. New chat resets the thread, not the usage counters.
