# RATHOD AI

A mobile-first Hindi and English chat app. Guest messages stay in page memory. Only daily and weekly guest counters persist in the browser. Email login enables saved conversations, media and creator tools. Login tokens and provider keys are held in memory.

## Run locally

Use Node 22+ and Bash. Run `bash scripts/build.sh`, then `node scripts/test.mjs` and `node scripts/dev.mjs`. Open http://localhost:3000. Tests use simulated providers. Edit src/index.html and src/service.js, then rebuild worker/index.js before deploying. Deploy the worker to a server runtime, not static GitHub Pages.

## Configuration

- Configure Supabase Auth, email confirmation links and the two SQL migrations in chronological order on a new project. Set the Supabase URL and publishable key in both source files. Never ship a service role key.
- Settings → API keys lets visitors supply their own provider keys. RATHOD 3 selects Groq, 3.6 selects OpenRouter Free, 5.6 selects Gemini Flash. Auto tries Gemini, Groq, then OpenRouter. Prices and provider allowances depend on the visitor's account.
- The server accepts optional YOUTUBE_API_KEY for YouTube Data API v3, or users can supply it for a single page session. The public metadata fallback can be incomplete. No private video access. Captions can also be pasted. Only the extracted public text and user input are used for AI suggestions.
- Posters use local Canvas rendering after the signed-in quota check. AI Illustration uses a text model to draw a vector image. Set optional server secrets CF_ACCOUNT_ID and CF_AI_TOKEN for FLUX on Workers AI. Keep billing disabled for a free-only deployment. Do not commit keys or tokens.
- Guest usage is a browser preference, not an abuse prevention mechanism. Account limits are checked server-side and counted atomically in Supabase before a successful response is returned. For shared provider keys, add upstream rate limiting before opening access. External provider calls may consume provider quota even if the result is rejected or cancelled.
- Chat limits are 30 per day and 150 per Monday-based week. Images share 3 daily slots across modes. All periods use Asia/Kolkata. Download generated PNGs before closing. Audio, photo and PDF attachments up to 4 MiB go to Gemini. Saved chats include prompts and answers, not original attachments.
