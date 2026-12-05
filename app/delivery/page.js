import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { checkPin } from '@/lib/pin';
export const dynamic = 'force-dynamic';
export async function POST(req) {
  const { phone, pin, action, id } = await req.json();
  const s = db();
  const { data: p } = await s.from('delivery_partners').select('id,full_name,pin_hash,is_active').eq('phone', String(phone || '')).maybeSingle();
  if (!p || !p.is_active || !checkPin(pin, p.pin_hash)) return NextResponse.json({ error: 'फ़ोन नंबर या PIN गलत है।' }, { status: 401 });
  if (action === 'out' || action === 'delivered') {
    const fields = action === 'out' ? { status: 'out for delivery' } : { status: 'delivered', delivered_at: new Date().toISOString() };
    const { error } = await s.from('orders').update(fields).eq('id', id).eq('partner_id', p.id).in('status', ['new', 'confirmed', 'out for delivery']);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  const { data: orders } = await s.from('orders')
    .select('id,name,phone,address,pincode,items,total,payment,payment_status,status')
    .eq('partner_id', p.id).in('status', ['new', 'confirmed', 'out for delivery']).order('id');
  return NextResponse.json({ name: p.full_name, orders: orders || [] });
}
