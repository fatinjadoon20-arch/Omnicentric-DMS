import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://dhtjryphxluhuwyqjued.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_ZnZHJ_Qc32rJ4OU0GjH4Uw_lKJdC8Cg";
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Indhd2F4a3dleWZ3YnNvcGR1dWRiIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4Mjg5MDA5OCwiZXhwIjoyMDk4NDY2MDk4fQ.97UjkryfyRAN9NZu685dfyG5VquGsIddbkuVjguj8cg";

// Public Supabase Client (safe for client-side queries or Storage uploads)
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Admin Service Role Client (server-side only, bypasses RLS)
export const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
