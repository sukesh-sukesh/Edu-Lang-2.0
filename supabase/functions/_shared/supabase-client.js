// Dual-Runtime Supabase Client & Environment Helper
// Works seamlessly in both Deno (Supabase Edge Functions / Deno Oak) and Node.js

/**
 * Reads an environment variable in either Deno or Node.js runtime.
 * @param {string} key 
 * @returns {string | undefined}
 */
export function getEnv(key) {
  if (typeof Deno !== 'undefined' && Deno?.env) {
    return Deno.env.get(key);
  }
  if (typeof process !== 'undefined' && process?.env) {
    return process.env[key];
  }
  return undefined;
}

/**
 * Creates a Supabase client using dynamic import.
 * - In Deno / Edge Functions: imports 'https://esm.sh/@supabase/supabase-js@2.39.3'
 * - In Node.js: imports '@supabase/supabase-js' from node_modules
 * 
 * @param {string} url 
 * @param {string} key 
 * @param {object} [options]
 * @returns {Promise<any>}
 */
export async function getSupabaseClient(url, key, options = {}) {
  if (!url || !key) return null;

  try {
    let createClient;
    if (typeof Deno !== 'undefined') {
      const mod = await import('https://esm.sh/@supabase/supabase-js@2.39.3');
      createClient = mod.createClient;
    } else {
      const mod = await import('@supabase/supabase-js');
      createClient = mod.createClient;
    }
    return createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      ...options,
    });
  } catch (err) {
    console.warn('Unable to initialize Supabase client:', err.message);
    return null;
  }
}

/**
 * Creates a caller-scoped Supabase client that forwards the incoming request's
 * Bearer JWT token to PostgREST for Row Level Security (RLS) enforcement.
 * Also verifies and extracts the authenticated user from the token.
 * 
 * @param {Request | object} req 
 * @returns {Promise<{ supabase: any, user: any, userId: string | null, isServiceRole: boolean }>}
 */
export async function getScopedSupabaseClient(req) {
  const supabaseUrl = getEnv('SUPABASE_URL') || getEnv('VITE_SUPABASE_URL');
  const anonKey = getEnv('SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_ANON_KEY') || getEnv('VITE_SUPABASE_PUBLISHABLE_KEY');
  const serviceKey = getEnv('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !anonKey) {
    return { supabase: null, user: null, userId: null, isServiceRole: false };
  }

  let authHeader = '';
  if (req) {
    if (typeof req.headers?.get === 'function') {
      authHeader = req.headers.get('authorization') || '';
    } else if (req.headers && typeof req.headers === 'object') {
      authHeader = req.headers['authorization'] || req.headers['Authorization'] || '';
    }
  }

  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  const isServiceRole = Boolean(serviceKey && token && token === serviceKey);
  const clientKey = isServiceRole ? serviceKey : anonKey;

  const clientOptions = {
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    },
  };

  const supabase = await getSupabaseClient(supabaseUrl, clientKey, clientOptions);

  let user = null;
  let userId = null;

  if (supabase && token && !isServiceRole) {
    try {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) {
        user = data.user;
        userId = data.user.id;
      }
    } catch (_err) {
      // Invalid, expired, or anon token
    }
  }

  return {
    supabase,
    user,
    userId,
    isServiceRole,
  };
}
