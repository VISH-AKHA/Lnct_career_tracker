import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env?.VITE_SUPABASE_URL?.trim() || '';
const supabaseAnonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim() || '';

const hasValidConfig =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-id') &&
  !supabaseAnonKey.includes('your-supabase-anon-key') &&
  /^https:\/\/.+\.supabase\.co$/i.test(supabaseUrl);

export const isSupabaseConfigured = hasValidConfig;

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

/**
 * Verifies Supabase connectivity and auth reachability without mutating any data.
 */
export async function testSupabaseConnection() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      configured: false,
      connected: false,
      message: 'Supabase URL or Anon Key is not configured in .env.local.',
    };
  }

  try {
    const { error: authError } = await supabase.auth.getSession();
    if (authError) {
      return {
        configured: true,
        connected: false,
        message: `Auth check failed: ${authError.message}`,
      };
    }

    // Read-only head query against companies (authenticated or anon policy check)
    const { error: dbError } = await supabase
      .from('companies')
      .select('id', { count: 'exact', head: true });

    if (dbError && !/permission denied|row-level security|JWT/i.test(dbError.message)) {
      return {
        configured: true,
        connected: false,
        message: `Database check failed: ${dbError.message}`,
      };
    }

    return {
      configured: true,
      connected: true,
      message: 'Connected to Supabase Auth and PostgreSQL successfully.',
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      message: err?.message || 'Unexpected Supabase connection error.',
    };
  }
}
