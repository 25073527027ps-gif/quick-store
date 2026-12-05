
import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { db, inArea, FREE_ABOVE, SHIPPING } from '@/lib/supabase';

const bad = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

export async function POST(req) {
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

    if (!token) {
      return bad('Order करने से पहले Login या Account Create करें।', 401);
    }

    const supa = db();

    const { data: authData, error: authError } =
      await supa.auth.getUser(token);

    if (authError || !authData?.user) {
      return bad('आपका Login Session समाप्त हो गया है। दोबारा Login करें।', 401);
    }

    const user = authData.user;

    const { name, phone, address, pincode, items, payment } =
      await req.json();

    const online = payment === 'ONLINE';

    if (!name?.trim() || !address?.trim()) {
      return bad('नाम और पता भरें।');
    }

    if (!/^[6-9]\d{9}$/.test(phone || '')) {
      return bad('सही 10 अंकों का मोबाइल नंबर डालें।');
    }

    if (!/^\d{6}$/.test(pincode || '') || !inArea(pincode)) {
      return bad('अभी हम सिर्फ़ दिल्ली और उत्तर प्रदेश में डिलीवर करते हैं।');
    }

    if (!Array.isArray(items) || !items.length) {
      return bad('कार्ट खाली है।');
    }

    if (online && !(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET)) {
      return bad('ऑनलाइन पेमेंट अभी चालू नहीं है। Cash on Delivery चुनें।');
    }

    const { data: prods, error: productError } = await supa
      .from('products')
      .select('*')
      .in('id', items.map(i => i.id))
      .eq('in_stock', true);

    if (productError) throw productError;

    const lines = [];

    for (const item of items) {
      const product = prods?.find(p => p.id === item.id);
      const qty = Math.floor(Number(item.qty));

      if (!product || !(qty > 0 && qty <= 50)) {
        return bad('कोई सामान उपलब्ध नहीं है। कार्ट दोबारा देखें।');
      }

      lines.push({
        id: product.id,
        name: product.name,
        price: product.price,
        qty
      });
    }

    const subtotal = lines.reduce(
      (sum, item) => sum + item.price * item.qty, 0
    );

    const delivery = subtotal >= FREE_ABOVE ? 0 : SHIPPING;
    const total = subtotal + delivery;
    const deliveryOtp = String(randomInt(100000, 1000000));

    const { data: order, error } = await supa
      .from('orders')
      .insert({
        user_id: user.id,
        name: name.trim(),
        phone,
        address: address.trim(),
        pincode,
        items: lines,
        subtotal,
        delivery,
        total,
        delivery_otp: deliveryOtp,
        delivery_otp_verified: false,
        payment: online ? 'ONLINE' : 'COD',
        payment_status: online ? 'pending' : 'cod',
        status: online ? 'pending_payment' : 'new'
      })
      .select('id,total')
      .single();

    if (error) throw error;

    if (!online) {
      return NextResponse.json(order);
    }

    const auth = Buffer.from(
      `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
    ).toString('base64');

    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: total * 100,
        currency: 'INR',
        receipt: `qs_${order.id}`
      })
    });

    const razorpay = await response.json();

    if (!response.ok || !razorpay.id) {
      await supa.from('orders')
        .update({ status: 'cancelled', payment_status: 'failed' })
        .eq('id', order.id);

      return bad('पेमेंट शुरू नहीं हो पाया। दोबारा कोशिश करें।', 502);
    }

    await supa.from('orders')
      .update({ razorpay_order_id: razorpay.id })
      .eq('id', order.id);

    return NextResponse.json({
      id: order.id,
      total,
      rzp_order_id: razorpay.id,
      amount: total * 100,
      key_id: process.env.RAZORPAY_KEY_ID
    });

  } catch (error) {
    console.error('Order API error:', error);
    return bad(error.message || 'ऑर्डर सेव नहीं हुआ।', 500);
  }
}
