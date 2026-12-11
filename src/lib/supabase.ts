import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Vite exposes only VITE_-prefixed env vars to the client bundle.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/**
 * Supabase client, or `null` when the app is running in local/demo mode
 * (no Supabase project configured). Every backend call must tolerate `null`.
 */
export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

export const isSupabaseEnabled = (): boolean => supabase !== null;

export const SUPABASE_TABLES = {
  incidents: 'incidents',
  profiles: 'profiles',
  favorites: 'favorites',
  savedPlaces: 'saved_places',
  sharedSessions: 'shared_sessions',
} as const;
