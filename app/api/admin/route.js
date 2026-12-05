
import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { db } from '@/lib/supabase';
import { hashPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

const bad = (m, s = 400) =>
  NextResponse.json({ error: m }, { status: s });

function authorized(req) {
  return Boolean(
    process.env.ADMIN_PASSWORD &&
    req.headers.get('x-admin-key') === process.env.ADMIN_PASSWORD
  );
}

export async function GET(req) {
  if (!authorized(req)) return bad('गलत पासवर्ड', 401);

  try {
    const s = db();

    const [orders, partners, products] = await Promise.all([
      s.from('store_orders').select('*').order('created_at', { ascending: false }),
      s.from('delivery_partners').select('id,full_name,phone,is_active').order('created_at', { ascending: false }),
      s.from('products').select('*').order('id', { ascending: false })
    ]);

    if (orders.error) throw orders.error;
    if (partners.error) throw partners.error;
    if (products.error) throw products.error;

    return NextResponse.json({
      orders: orders.data || [],
      partners: partners.data || [],
      products: products.data || []
    });
  } catch (e) {
    return bad(e.message || 'डेटा लोड नहीं हुआ', 500);
  }
}

export async function POST(req) {
  if (!authorized(req)) return bad('गलत पासवर्ड', 401);

  try {
    const b = await req.json();
    const s = db();
    let result;
    let generatedPin = null;

    if (b.action === 'addPartner' || b.action === 'resetPartnerPin') {
      const isReset = b.action === 'resetPartnerPin';

      if (isReset && !b.id) return bad('पार्टनर ID जरूरी है।');

      let name = String(b.name || '').trim();
      let phone = String(b.phone || '').trim();

      if (isReset) {
        const partner = await s.from('delivery_partners')
          .select('id')
          .eq('id', b.id)
          .maybeSingle();

        if (partner.error) throw partner.error;
        if (!partner.data) return bad('पार्टनर नहीं मिला।', 404);
      } else {
        if (!name || !/^[6-9]\d{9}$/.test(phone)) {
          return bad('नाम और सही 10 अंकों का मोबाइल भरें।');
        }
      }

      generatedPin = String(randomInt(100000, 1000000));
      const values = { pin_hash: hashPin(generatedPin) };

      if (isReset) {
        result = await s.from('delivery_partners')
          .update(values)
          .eq('id', b.id);
      } else {
        result = await s.from('delivery_partners').insert({
          full_name: name,
          phone,
          ...values,
          is_active: true
        });
      }

    } else if (b.action === 'partnerActive') {
      result = await s.from('delivery_partners')
        .update({ is_active: Boolean(b.active) })
        .eq('id', b.id);

    } else if (b.action === 'assign') {
      result = await s.from('store_orders')
        .update({
          partner_id: b.partner_id || null,
          assigned_at: b.partner_id ? new Date().toISOString() : null
        })
        .eq('id', b.id);

    } else if (b.action === 'status') {
      const allowed = [
        'new',
        'confirmed',
        'out for delivery',
        'cancelled',
        'pending_payment'
      ];

      if (!allowed.includes(b.status)) {
        return bad('ऑर्डर Delivered करने के लिए ग्राहक का OTP जरूरी है।');
      }

      result = await s.from('store_orders')
        .update({ status: b.status })
        .eq('id', b.id);

    } else if (b.action === 'add') {
      const p = b.product || {};

      if (!String(p.name || '').trim() ||
          !Number.isFinite(Number(p.price)) ||
          Number(p.price) < 0) {
        return bad('प्रोडक्ट का नाम और सही कीमत भरें।');
      }

      result = await s.from('products').insert({
        name: String(p.name).trim(),
        unit: p.unit || null,
        price: Number(p.price),
        category: p.category || null,
        emoji: p.emoji || '🛒',
        in_stock: true
      });

    } else if (b.action === 'update') {
      const fields = {};

      if (b.fields && Object.hasOwn(b.fields, 'price')) {
        const price = Number(b.fields.price);
        if (!Number.isFinite(price) || price < 0) {
          return bad('कीमत सही नहीं है।');
        }
        fields.price = price;
      }

      if (b.fields && Object.hasOwn(b.fields, 'in_stock')) {
        fields.in_stock = Boolean(b.fields.in_stock);
      }

      if (!Object.keys(fields).length) {
        return bad('बदलने के लिए डेटा नहीं मिला।');
      }

      result = await s.from('products').update(fields).eq('id', b.id);

    } else if (b.action === 'delete') {
      result = await s.from('products').delete().eq('id', b.id);

    } else {
      return bad('यह Admin action उपलब्ध नहीं है।');
    }

    if (result.error) throw result.error;

    return NextResponse.json({
      success: true,
      ...(generatedPin ? { generatedPin } : {})
    });

  } catch (e) {
    return bad(e.message || 'काम पूरा नहीं हुआ', 500);
  }
}
