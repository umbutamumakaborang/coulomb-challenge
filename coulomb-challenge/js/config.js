import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://hokjmghfscznbnvlseeu.supabase.co";
export const SUPABASE_ANON_KEY = "sb_publishable_U7Fz1UA3CjE81H7UwSXzRA_KWGfg9DD";

export const isSupabaseConfigured =
  /^https?:\/\//i.test(SUPABASE_URL) &&
  !SUPABASE_URL.includes("ISI_PROJECT_URL") &&
  SUPABASE_ANON_KEY.trim().length > 0 &&
  !SUPABASE_ANON_KEY.includes("ISI_PUBLISHABLE_KEY");

// Hindari error URL tidak valid dari createClient saat placeholder belum diganti.
export const supabase = isSupabaseConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
