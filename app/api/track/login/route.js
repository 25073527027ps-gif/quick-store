import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const { email, password } = await req.json();
    const e = String(email || '').trim().toLowerCase();
    const p = String(password || '');

    if (!/^\S+@\S+\.\S+$/.test(e) || !p) {
      return NextResponse.json({ error: 'Email और Password भरें।' }, { status: 400 });
    }

    const { data, error } = await db().auth.signInWithPassword({ email: e, password: p });

    if (error || !data?.session) {
      return NextResponse.json({ error: 'Email या Password गलत है।' }, { status: 401 });
    }

    return NextResponse.json({
      token: data.session.access_token,
      name: data.user?.user_metadata?.full_name || ''
    });
  } catch (err) {
    console.error('Track login error:', err);
    return NextResponse.json({ error: 'कुछ गड़बड़ हुई। दोबारा कोशिश करें।' }, { status: 500 });
  }
}
