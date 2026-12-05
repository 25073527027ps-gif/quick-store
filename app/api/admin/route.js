
import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { db, inArea, FREE_ABOVE, SHIPPING } from '@/lib/supabase';

const bad = (m, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function POST(req) {
  const { name, phone, address, pincode, items, payment } = await req.json();
  const online = payment === 'ONLINE';

  if (!name?.trim() || !address?.trim()) return bad('नाम और पता भरें।');
  if (!/^[6-9]\d{9}$/.test(phone || '')) return bad('सही मोबाइल नंबर डालें।');
  if (!/^\d{6}$/.test(pincode || '') || !inArea(pincode)) return bad('डिलीवरी पिनकोड सही नहीं है।');
  if (!Array.isArray(items) || !items.length) return bad('कार्ट खाली है।');

  if (online && !(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)) {
    return bad('ऑनलाइन पेमेंट अभी चालू नहीं है। COD चुनें।');
  }

  const supa = db();
  const { data: prods } = await supa.from('products')
    .select('*').in('id', items.map(i => i.id)).eq('in_stock', true);

  const lines = [];
  for (const i of items) {
    const p = prods?.find(x => x.id === i.id);
    const q = Math.floor(i.qty);
    if (!p || !(q > 0 && q <= 50)) return bad('कार्ट दोबारा देखें।');
    lines.push({ id: p.id, name: p.name, price: p.price, qty: q });
  }

  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const delivery = subtotal >= FREE_ABOVE ? 0 : SHIPPING;
  const total = subtotal + delivery;
  const deliveryOtp = String(randomInt(100000, 1000000));

  const { data: order, error } = await supa.from('orders').insert({
    name: name.trim(), phone, address: address.trim(), pincode,
    items: lines, subtotal, delivery, total,
    payment: online ? 'ONLINE' : 'COD',
    payment_status: online ? 'pending' : 'cod',
    delivery_otp: deliveryOtp,
    delivery_otp_verified: false,
    status: online ? 'pending_payment' : 'new'
  }).select('id,total').single();

  if (error) return bad('ऑर्डर सेव नहीं हुआ।', 500);
  if (!online) return NextResponse.json(order);

  const auth = Buffer.from(
    \`\${process.env.RAZORPAY_KEY_ID}:\${process.env.RAZORPAY_KEY_SECRET}\`
  ).toString('base64');

  const r = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: \`Basic \${auth}\`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      amount: total * 100,
      currency: 'INR',
      receipt: \`qs_\${order.id}\`
    })
  });

  const rz = await r.json();

  if (!r.ok || !rz.id) {
    await supa.from('orders').update({
      status: 'cancelled',
      payment_status: 'failed'
    }).eq('id', order.id);
    return bad('पेमेंट शुरू नहीं हो पाया।', 502);
  }

  await supa.from('orders').update({
    razorpay_order_id: rz.id
  }).eq('id', order.id);

  return NextResponse.json({
    id: order.id,
    total,
    rzp_order_id: rz.id,
    amount: total * 100,
    key_id: process.env.RAZORPAY_KEY_ID
  });
}
