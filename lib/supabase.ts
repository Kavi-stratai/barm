import { createClient } from '@supabase/supabase-js';
import { Database } from '../types';

// Provided Supabase credentials
const PROVIDED_URL = 'https://zslujuqitousvywjzqwc.supabase.co';
const PROVIDED_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpzbHVqdXFpdG91c3Z5d2p6cXdjIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjU5NjM4MzIsImV4cCI6MjA4MTUzOTgzMn0.wFEcWukzz8Tl7nsK3N-iAetSiMN9KOzZtJpcxb72m5Y';

// Helper to get environment variables with fallbacks to provided credentials
const getEnv = (key: string, fallback: string): string => {
  if (typeof window !== 'undefined' && (window as any).env?.[key]) {
    return (window as any).env[key];
  }
  try {
    if (typeof process !== 'undefined' && process.env?.[key]) {
      return process.env[key] as string;
    }
  } catch (e) {
    // process.env might not be accessible
  }
  return fallback;
};

const supabaseUrl = getEnv('SUPABASE_URL', PROVIDED_URL);
const supabaseAnonKey = getEnv('SUPABASE_ANON_KEY', PROVIDED_ANON_KEY);

// Initialize client with guaranteed strings to prevent runtime errors
export const supabase = createClient<Database>(
  supabaseUrl || PROVIDED_URL,
  supabaseAnonKey || PROVIDED_ANON_KEY
);

// Helper to check if Supabase is properly configured
export const isSupabaseConfigured = !!supabaseUrl && !!supabaseAnonKey;
