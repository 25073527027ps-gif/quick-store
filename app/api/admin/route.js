
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { hashPin } from '@/lib/pin';

export const dynamic = 'force-dynamic';

const fail = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

function authorized(req) {
  const password = process.env.ADMIN_PASSWORD;
  return Boolean(password && req.headers.get('x-admin-key') === password);
}

export async function GET(req) {
  if (!authorized(req)) return fail('गलत पासवर्ड', 401);

  try {
    const supa = db();

    const [orders, partners, products] = await Promise.all([
      supa.from('orders').select('*').order('created_at', { ascending: false }),
      supa.from('delivery_partners')
        .select('id,full_name,phone,is_active')
        .order('created_at', { ascending: false }),
      supa.from('products').select('*').order('id', { ascending: false })
    ]);

    const error = orders.error || partners.error || products.error;
    if (error) throw error;

    return NextResponse.json({
      orders: orders.data || [],
      partners: partners.data || [],
      products: products.data || []
    });
  } catch (error) {
    return fail(error.message || 'डेटा लोड नहीं हुआ', 500);
  }
}

export async function POST(req) {
  if (!authorized(req)) return fail('गलत पासवर्ड', 401);

  try {
    const body = await req.json();
    const supa = db();
    let result;

    if (body.action === 'addPartner') {
      const name = String(body.name || '').trim();
      const phone = String(body.phone || '').trim();
      const pin = String(body.pin || '').trim();

      if (!name || !/^[6-9]\d{9}$/.test(phone) || !/^\d{6}$/.test(pin)) {
        return fail('नाम, सही 10 अंकों का मोबाइल और 6 अंकों का PIN भरें।');
      }

      result = await supa.from('delivery_partners').insert({
        full_name: name,
        phone,
        pin_hash: hashPin(pin),
        is_active: true
      });

    } else if (body.action === 'partnerActive') {
      result = await supa.from('delivery_partners')
        .update({ is_active: Boolean(body.active) })
        .eq('id', body.id);

    } else if (body.action === 'assign') {
      result = await supa.from('orders')
        .update({
          partner_id: body.partner_id || null,
          assigned_at: body.partner_id ? new Date().toISOString() : null
        })
        .eq('id', body.id);

    } else if (body.action === 'status') {
      const allowed = [
        'new', 'confirmed', 'out for delivery',
        'delivered', 'cancelled', 'pending_payment'
      ];

      if (!allowed.includes(body.status)) return fail('यह स्टेटस मान्य नहीं है।');

      const fields = { status: body.status };
      if (body.status === 'delivered') {
        fields.delivered_at = new Date().toISOString();
      }

      result = await supa.from('orders')
        .update(fields)
        .eq('id', body.id);

    } else if (body.action === 'add') {
      const p = body.product || {};

      if (!String(p.name || '').trim() || !(Number(p.price) >= 0)) {
        return fail('प्रोडक्ट का नाम और सही कीमत भरें।');
      }

      result = await supa.from('products').insert({
        name: String(p.name).trim(),
        unit: p.unit || null,
        price: Number(p.price),
        category: p.category || null,
        emoji: p.emoji || '🛒',
        in_stock: true
      });

    } else if (body.action === 'update') {
      const fields = {};

      if (body.fields && Object.hasOwn(body.fields, 'price')) {
        const price = Number(body.fields.price);
        if (!Number.isFinite(price) || price < 0) {
          return fail('कीमत सही नहीं है।');
        }
        fields.price = price;
      }

      if (body.fields && Object.hasOwn(body.fields, 'in_stock')) {
        fields.in_stock = Boolean(body.fields.in_stock);
      }

      if (!Object.keys(fields).length) {
        return fail('बदलने के लिए डेटा नहीं मिला।');
      }

      result = await supa.from('products')
        .update(fields)
        .eq('id', body.id);

    } else if (body.action === 'delete') {
      result = await supa.from('products')
        .delete()
        .eq('id', body.id);

    } else {
      return fail('यह Admin action उपलब्ध नहीं है।');
    }

    if (result?.error) throw result.error;

    return NextResponse.json({ success: true });

  } catch (error) {
    return fail(error.message || 'काम पूरा नहीं हुआ', 500);
  }
}
