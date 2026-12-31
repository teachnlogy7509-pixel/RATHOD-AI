import service from "./service.js";

Deno.serve((req: Request) => {
  const get = (name: string) => Deno.env.get(name) || "";
  let publishable = "";
  try {
    const keys = JSON.parse(get("SUPABASE_PUBLISHABLE_KEYS") || "{}");
    publishable = typeof keys.default === "string" ? keys.default : "";
  } catch { /* Fall back to the legacy public anon key. */ }
  let reserveKey = "";
  try { reserveKey = JSON.parse(get("SUPABASE_SECRET_KEYS") || "{}").default || ""; } catch {}
  const env = {
    RESERVE_KEY: reserveKey || get("SUPABASE_SERVICE_ROLE_KEY"),
    SUPABASE_URL: get("SUPABASE_URL"),
    SUPABASE_PUBLIC_KEY: publishable || get("SUPABASE_ANON_KEY"),
    GEMINI_API_KEY: get("GEMINI_API_KEY"),
    GROQ_API_KEY: get("GROQ_API_KEY"),
    OPENROUTER_API_KEY: get("OPENROUTER_API_KEY"),
    CF_ACCOUNT_ID: get("CF_ACCOUNT_ID"),
    CF_AI_TOKEN: get("CF_AI_TOKEN"),
    YOUTUBE_API_KEY: get("YOUTUBE_API_KEY"),
  };
  return service.fetch(req, env);
});
