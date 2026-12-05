import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { checkPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const { phone, pin, action, id } = await req.json();

    if (!phone || !pin) {
      return NextResponse.json({ error: 'Phone और PIN जरूरी हैं।' }, { status: 400 });
    }

    const s = db();

    const { data: p, error: partnerError } = await s
      .from('delivery_partners')
      .select('id,full_name,pin_hash,is_active')
      .eq('phone', String(phone))
      .maybeSingle();

    if (partnerError) throw partnerError;

    if (!p || !p.is_active || !checkPin(pin, p.pin_hash)) {
      return NextResponse.json({ error: 'फ़ोन नंबर या PIN गलत है।' }, { status: 401 });
    }

    if (action === 'out' || action === 'delivered') {
      if (!id) {
        return NextResponse.json({ error: 'Order ID जरूरी है।' }, { status: 400 });
      }

      const fields = action === 'out'
        ? { status: 'out for delivery' }
        : { status: 'delivered', delivered_at: new Date().toISOString() };

      const { error } = await s.from('orders')
        .update(fields)
        .eq('id', id)
        .eq('partner_id', p.id)
        .in('status', ['new', 'confirmed', 'out for delivery']);

      if (error) throw error;
    }

    const { data: orders, error } = await s.from('orders')
      .select('id,name,phone,address,pincode,items,total,payment,payment_status,status')
      .eq('partner_id', p.id)
      .in('status', ['new', 'confirmed', 'out for delivery'])
      .order('id');

    if (error) throw error;

    return NextResponse.json({ name: p.full_name, orders: orders || [] });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
