import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export const dynamic = 'force-dynamic';
const ok = (req) => process.env.ADMIN_PASSWORD && req.headers.get('x-admin-key') === process.env.ADMIN_PASSWORD;
const no = () => NextResponse.json({ error: 'गलत पासवर्ड' }, { status: 401 });
export async function GET(req) {
  if (!ok(req)) return no();
  const s = db();
  const [o, p] = await Promise.all([s.from('orders').select('*').order('id', { ascending: false }).limit(100), s.from('products').select('*').order('id')]);
  return NextResponse.json({ orders: o.data || [], products: p.data || [] });
}
export async function POST(req) {
  if (!ok(req)) return no();
  const b = await req.json(), s = db();
  let r;
  if (b.action === 'status') r = await s.from('orders').update({ status: b.status }).eq('id', b.id);
  else if (b.action === 'update') r = await s.from('products').update(b.fields).eq('id', b.id);
  else if (b.action === 'add') r = await s.from('products').insert(b.product);
  else if (b.action === 'delete') r = await s.from('products').delete().eq('id', b.id);
  else return NextResponse.json({ error: 'bad action' }, { status: 400 });
  if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
