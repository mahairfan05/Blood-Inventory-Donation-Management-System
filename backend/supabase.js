
const { createClient } = require("@supabase/supabase-js");

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing Supabase credentials. Check backend/.env");
}

const supabase = createClient(supabaseUrl, supabaseKey);

function createPublicSupabase() {
  if (!publicKey) throw new Error("Missing SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY).");
  return createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function createUserSupabase(accessToken) {
  if (!publicKey) throw new Error("Missing SUPABASE_PUBLISHABLE_KEY (or SUPABASE_ANON_KEY).");
  return createClient(supabaseUrl, publicKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    accessToken: async () => accessToken,
  });
}

module.exports = { supabase, createPublicSupabase, createUserSupabase };
