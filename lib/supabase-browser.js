
import { createClient } from '@supabase/supabase-js';

let client = null;

function getClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error(
      'Supabase configuration missing. Check NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in Vercel.'
    );
  }

  if (!client) {
    client = createClient(url, key);
  }

  return client;
}

export const supabaseBrowser = {
  auth: {
    signInWithPassword: (...args) =>
      getClient().auth.signInWithPassword(...args),

    signOut: (...args) =>
      getClient().auth.signOut(...args),

    getUser: (...args) =>
      getClient().auth.getUser(...args),

    getSession: (...args) =>
      getClient().auth.getSession(...args)
  }
};
