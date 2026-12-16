import { createClient } from "@supabase/supabase-js";

const rawUrl = (import.meta.env.VITE_SUPABASE_URL || "https://placeholder-project.supabase.co").trim();
export const SUPABASE_URL = rawUrl.startsWith("//")
  ? `https:${rawUrl}`
  : !rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")
  ? `https://${rawUrl}`
  : rawUrl;

const SUPABASE_PUBLISHABLE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "placeholder-anon-key").trim();

/**
 * Checks whether valid Supabase credentials have been provided in .env
 */
export const isSupabaseConfigured = () => {
  const url = SUPABASE_URL;
  const key = SUPABASE_PUBLISHABLE_KEY;
  return Boolean(
    url &&
    key &&
    !url.includes("placeholder") &&
    !url.includes("your-project")
  );
};

/**
 * Probes the Supabase authentication health endpoint
 */
export const checkSupabaseConnectivity = async () => {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: "Supabase credentials are not configured in .env. Please set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.",
    };
  }
  try {
    const healthUrl = `${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/health`;
    const res = await fetch(healthUrl, {
      headers: { 'apikey': SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) {
      return { ok: false, error: `Supabase server returned HTTP ${res.status}` };
    }
    return { ok: true, status: res.status };
  } catch (err) {
    return {
      ok: false,
      error: `Cannot connect to Supabase at ${SUPABASE_URL}. Host is unreachable (${err.message}).`,
    };
  }
};

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: localStorage,
    persistSession: true,
    autoRefreshToken: true,
  },
});

export { supabase };
