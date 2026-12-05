import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
// Backup in case the customer closes the page right after paying.
export async function POST(req) {
  const raw = await req.text();
  const sig = req.headers.get('x-razorpay-signature') || '';
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || '').update(raw).digest('hex');
  const a = Buffer.from(expected), b = Buffer.from(sig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return NextResponse.json({ error: 'bad signature' }, { status: 400 });
  const ev = JSON.parse(raw);
  if (ev.event === 'order.paid') {
    const oid = ev.payload?.order?.entity?.id, pid = ev.payload?.payment?.entity?.id;
    if (oid) await db().from('orders').update({ payment_status: 'paid', razorpay_payment_id: pid, status: 'new' }).eq('razorpay_order_id', oid).eq('status', 'pending_payment');
  }
  return NextResponse.json({ ok: true });
}
