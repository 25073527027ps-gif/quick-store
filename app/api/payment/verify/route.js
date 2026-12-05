import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
export async function POST(req) {
  const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || '').update(`${razorpay_order_id}|${razorpay_payment_id}`).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(String(razorpay_signature || ''));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: 'पेमेंट वेरिफ़ाई नहीं हुआ।' }, { status: 400 });
  const { data, error } = await db().from('orders')
    .update({ payment_status: 'paid', razorpay_payment_id, status: 'new' })
    .eq('id', order_id).eq('razorpay_order_id', razorpay_order_id).select('id,total').single();
  if (error || !data) return NextResponse.json({ error: 'ऑर्डर नहीं मिला।' }, { status: 404 });
  return NextResponse.json(data);
}
