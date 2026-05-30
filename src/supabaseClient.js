import { createClient } from "@supabase/supabase-js";

const rawUrl = import.meta.env.VITE_SUPABASE_URL;
const rawKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Usar placeholders válidos si no están configurados para evitar que la app explote al importar
const supabaseUrl = rawUrl && rawUrl !== "YOUR_SUPABASE_URL" && rawUrl.trim() !== ""
  ? rawUrl
  : "https://placeholder-project.supabase.co";

const supabaseAnonKey = rawKey && rawKey !== "YOUR_SUPABASE_ANON_KEY" && rawKey.trim() !== ""
  ? rawKey
  : "placeholder-anon-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
