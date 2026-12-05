
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { checkPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

const bad = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function POST(req) {
  try {
    const { phone, pin, action = 'login', id, otp } = await req.json();

    if (!phone || !pin) return bad('Phone और PIN जरूरी हैं।');

    const s = db();

    const { data: p, error: pe } = await s
      .from('delivery_partners')
      .select('id,full_name,pin_hash,is_active')
      .eq('phone', String(phone))
      .maybeSingle();

    if (pe) throw pe;

    if (!p || !p.is_active || !checkPin(pin, p.pin_hash)) {
      return bad('फ़ोन नंबर या PIN गलत है।', 401);
    }

    if (action === 'out') {
      if (!id) return bad('Order ID जरूरी है।');

      const { data, error } = await s.from('orders')
        .update({ status: 'out for delivery' })
        .eq('id', id)
        .eq('partner_id', p.id)
        .in('status', ['new', 'confirmed', 'out for delivery'])
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) return bad('यह ऑर्डर उपलब्ध नहीं है।');
    }

    if (action === 'delivered') {
      if (!id) return bad('Order ID जरूरी है।');
      if (!/^\d{6}$/.test(String(otp || ''))) {
        return bad('ग्राहक का 6 अंकों का OTP डालें।');
      }

      const { data: order, error: oe } = await s.from('orders')
        .select('id,delivery_otp,delivery_otp_verified,status')
        .eq('id', id)
        .eq('partner_id', p.id)
        .maybeSingle();

      if (oe) throw oe;
      if (!order) return bad('ऑर्डर नहीं मिला।');
      if (order.status !== 'out for delivery') {
        return bad('पहले Out for Delivery करें।');
      }
      if (order.delivery_otp_verified) {
        return bad('यह OTP पहले ही इस्तेमाल हो चुका है।');
      }
      if (!order.delivery_otp || String(order.delivery_otp) !== String(otp)) {
        return bad('ग्राहक का OTP गलत है।');
      }

      const { data, error } = await s.from('orders')
        .update({
          status: 'delivered',
          delivered_at: new Date().toISOString(),
          delivery_otp_verified: true
        })
        .eq('id', id)
        .eq('partner_id', p.id)
        .eq('status', 'out for delivery')
        .eq('delivery_otp_verified', false)
        .eq('delivery_otp', String(otp))
        .select('id')
        .maybeSingle();

      if (error) throw error;
      if (!data) return bad('OTP verify नहीं हुआ। दोबारा Refresh करें।');
    }

    const { data: orders, error } = await s.from('orders')
      .select('id,name,phone,address,pincode,items,total,payment,payment_status,status')
      .eq('partner_id', p.id)
      .in('status', ['new', 'confirmed', 'out for delivery'])
      .order('id');

    if (error) throw error;

    return NextResponse.json({
      name: p.full_name,
      orders: orders || []
    });

  } catch (error) {
    return bad(error.message || 'Server error', 500);
  }
}
