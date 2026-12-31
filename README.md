# RATHOD AI

A mobile-first Hindi and English chat app. Guest messages stay in page memory. Only daily and weekly guest counters persist in the browser. Email login enables saved conversations, media and creator tools. Login tokens and provider keys are held in memory.

## Run locally

Use Node 22+ and Bash. Run `bash scripts/build.sh`, then `node scripts/test.mjs` and `node scripts/dev.mjs`. Open http://localhost:3000. Tests use simulated providers. Edit src/index.html and src/service.js, then rebuild worker/index.js before deploying. Deploy the worker to a server runtime, not static GitHub Pages.

## Configuration

- Configure Supabase Auth, email confirmation links and the SQL migrations in chronological order on a new project. Set the Supabase URL and publishable key in both source files. Never ship a service role key.
- Settings → API keys lets visitors supply their own provider keys. RATHOD 3 selects Groq, 3.6 selects OpenRouter Free, 5.6 tries Gemini Flash, then optionally Cerebras for text-only chat. Auto tries Gemini, Groq, then OpenRouter. Prices and provider allowances depend on the visitor's account.
- The server accepts optional YOUTUBE_API_KEY for YouTube Data API v3, or users can supply it for a single page session. The public metadata fallback can be incomplete. No private video access. Captions can also be pasted. Only the extracted public text and user input are used for AI suggestions.
- Posters use local Canvas rendering after the signed-in quota check. AI Illustration uses a text model to draw a vector image. Set optional server secrets CF_ACCOUNT_ID and CF_AI_TOKEN for FLUX on Workers AI. Keep billing disabled for a free-only deployment. Do not commit keys or tokens.
- Guest usage is a browser preference, not an abuse prevention mechanism. Account limits are checked server-side and counted atomically in Supabase before a successful response is returned. For shared provider keys, add upstream rate limiting before opening access. External provider calls may consume provider quota even if the result is rejected or cancelled.
- Chat limits are 30 per day and 150 per Monday-based week. Images share 3 daily slots across modes. All periods use Asia/Kolkata. Download generated PNGs before closing. Audio, photo and PDF attachments up to 4 MiB go to Gemini. Saved chats include prompts and answers, not original attachments.

## Memory, style and provider slots

Personal API keys entered in Settings are session-only. Choose the correct provider for each of up to 20 slots. The server also accepts an optional RATHOD_KEYS secret containing a JSON array of up to 20 objects with provider (Gemini, Groq or OpenRouter) and key. Never add real keys to the repository. Only authenticated requests without matching personal keys can use that server pool. A provider rate limit skips to the next provider in Auto or RATHOD 5.6. Other explicit model selections stay with their provider. Cerebras is an optional personal trial route in RATHOD 5.6 only; it is excluded from the shared server key pool and Auto. Only one Cerebras key is attempted per request. The app does not provision provider accounts, pay, or top up credits. Trial eligibility, expiration and account billing depend on the provider; the app cannot confirm a key has trial credits. Attachments continue to use Gemini. Client counters and provider allowances are independent.

Apply 20261230000300_recall.sql after the initial migrations. Memory is opt-in for the current login session. The database returns excerpts from the ten newest other chats owned by the authenticated account. Excerpts can go to the AI provider including fallback providers. Turn Memory off to stop future retrieval. Deleting an old chat removes it from future recall, but does not remove text already copied into other chats. Selecting New chat clears the active thread and leaves account quotas unchanged. Older threads stay in history. Guest chats cannot use cross-chat recall.

Each thread allows 150 individual messages (75 complete exchanges). The model receives selected context, not a verbatim archive. File bytes are not remembered. Style presets apply to chat and file answers. Writer drafts messages for other people.

## Cloudflare
Use a Workers AI binding named AI on a Cloudflare deployment or provide CF_ACCOUNT_ID and CF_AI_TOKEN as private server environment variables. Keep paid services disabled. After login, shared AI models use the account quota. Auto may send context to Cloudflare if other routes fail. RATHOD Voice transcribes an audio file, while Gemini handles questions about the audio. Never commit tokens.
