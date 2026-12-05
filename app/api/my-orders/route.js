import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) {
      return NextResponse.json({ error: 'पहले Login करें।' }, { status: 401 });
    }

    const s = db();
    const { data: au, error: ae } = await s.auth.getUser(token);
    if (ae || !au?.user) {
      return NextResponse.json({ error: 'Login की अवधि खत्म हो गई। दोबारा Login करें।' }, { status: 401 });
    }

    const { data: rows, error } = await s
      .from('orders')
      .select('id,status,items,total,payment,payment_status,created_at,address,pincode,delivery_otp,delivery_otp_verified,partner_id')
      .eq('user_id', au.user.id)
      .order('id', { ascending: false })
      .limit(30);

    if (error) throw error;

    const ids = [...new Set((rows || []).map(r => r.partner_id).filter(Boolean))];
    const partners = {};
    if (ids.length) {
      const { data: ps } = await s.from('delivery_partners').select('id,full_name,phone').in('id', ids);
      (ps || []).forEach(p => { partners[p.id] = p; });
    }

    const orders = (rows || []).map(r => {
      const p = r.partner_id ? partners[r.partner_id] : null;
      const showOtp = r.status === 'out for delivery' && !r.delivery_otp_verified;
      return {
        id: r.id,
        status: r.status,
        items: r.items,
        total: r.total,
        payment: r.payment,
        payment_status: r.payment_status,
        created_at: r.created_at,
        address: r.address,
        pincode: r.pincode,
        delivery_otp: showOtp ? r.delivery_otp : null,
        partner: p && ['confirmed', 'out for delivery'].includes(r.status)
          ? { name: p.full_name, phone: p.phone }
          : null
      };
    });

    return NextResponse.json({ orders });
  } catch (err) {
    console.error('My orders error:', err);
    return NextResponse.json({ error: 'ऑर्डर नहीं लोड हो पाए। दोबारा कोशिश करें।' }, { status: 500 });
  }
}
