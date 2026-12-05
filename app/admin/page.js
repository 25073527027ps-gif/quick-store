import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { hashPin } from '@/lib/pin';
export const dynamic = 'force-dynamic';
const ok = (req) => process.env.ADMIN_PASSWORD && req.headers.get('x-admin-key') === process.env.ADMIN_PASSWORD;
const no = () => NextResponse.json({ error: 'गलत पासवर्ड' }, { status: 401 });
const bad = (m) => NextResponse.json({ error: m }, { status: 400 });
export async function GET(req) {
  if (!ok(req)) return no();
  const s = db();
  const [o, p, d] = await Promise.all([
    s.from('orders').select('*').order('id', { ascending: false }).limit(100),
    s.from('products').select('*').order('id'),
    s.from('delivery_partners').select('id,full_name,phone,is_active').order('created_at')]);
  return NextResponse.json({ orders: o.data || [], products: p.data || [], partners: d.data || [] });
}
export async function POST(req) {
  if (!ok(req)) return no();
  const b = await req.json(), s = db();
  let r;
  if (b.action === 'status') r = await s.from('orders').update({ status: b.status }).eq('id', b.id);
  else if (b.action === 'update') r = await s.from('products').update(b.fields).eq('id', b.id);
  else if (b.action === 'add') r = await s.from('products').insert(b.product);
  else if (b.action === 'delete') r = await s.from('products').delete().eq('id', b.id);
  else if (b.action === 'addPartner') {
    const phone = String(b.phone || '').trim(), pin = String(b.pin || '');
    if (!b.name?.trim()) return bad('पार्टनर का नाम भरें।');
    if (!/^[6-9]\d{9}$/.test(phone)) return bad('सही 10 अंकों का मोबाइल नंबर डालें।');
    if (!/^\d{6}$/.test(pin)) return bad('PIN ठीक 6 अंकों का होना चाहिए।');
    const ex = await s.from('delivery_partners').select('id').eq('phone', phone).maybeSingle();
    if (ex.data) return bad('यह नंबर पहले से जुड़ा है।');
    r = await s.from('delivery_partners').insert({ full_name: b.name.trim(), phone, pin_hash: hashPin(pin) });
  }
  else if (b.action === 'partnerActive') r = await s.from('delivery_partners').update({ is_active: !!b.active }).eq('id', b.id);
  else if (b.action === 'assign') {
    const f = b.partner_id ? { partner_id: b.partner_id, assigned_at: new Date().toISOString() } : { partner_id: null, assigned_at: null };
    r = await s.from('orders').update(f).eq('id', b.id);
    if (!r.error && b.partner_id) await s.from('orders').update({ status: 'confirmed' }).eq('id', b.id).eq('status', 'new');
  }
  else return NextResponse.json({ error: 'bad action' }, { status: 400 });
  if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
