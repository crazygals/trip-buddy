import { createClient } from '@supabase/supabase-js';

// 👉 Put your keys in a .env file (see .env.example), or replace the placeholders here.
//    Supabase → Project Settings → API → Project URL + anon public key.
//    The anon key is safe to ship in a static site: Row Level Security protects the data.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY';

export const isConfigured = !SUPABASE_URL.startsWith('YOUR_') && !SUPABASE_ANON_KEY.startsWith('YOUR_');

export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isConfigured ? SUPABASE_ANON_KEY : 'placeholder-key',
);
