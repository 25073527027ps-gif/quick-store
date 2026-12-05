
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';
import { randomInt, randomBytes, scryptSync } from 'crypto';

export const dynamic = 'force-dynamic';

function isAdmin(request) {
  const key = request.headers.get('x-admin-key');
  return !!process.env.ADMIN_PASSWORD &&
    key === process.env.ADMIN_PASSWORD;
}

export async function GET(request) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { data, error } = await db()
      .from('phone_verification_requests')
      .select('id, customer_name, phone, created_at, request_status')
      .eq('request_status', 'pending')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({ requests: data || [] });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: 'Could not load requests.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  if (!isAdmin(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { requestId } = await request.json();

    if (!requestId) {
      return NextResponse.json(
        { error: 'Request ID is required.' },
        { status: 400 }
      );
    }

    const supabase = db();

    const { data: customer, error: findError } = await supabase
      .from('phone_verification_requests')
      .select('*')
      .eq('id', requestId)
      .eq('request_status', 'pending')
      .maybeSingle();

    if (findError) throw findError;

    if (!customer) {
      return NextResponse.json(
        { error: 'Request not found or already processed.' },
        { status: 404 }
      );
    }

    const otp = String(randomInt(100000, 1000000));
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(otp, salt, 64).toString('hex');

    const { error: updateError } = await supabase
      .from('phone_verification_requests')
      .update({
        otp_code: `${salt}:${hash}`,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
        attempts: 0,
        request_status: 'approved'
      })
      .eq('id', requestId);

    if (updateError) throw updateError;

    const message = `Hello ${customer.customer_name}, your Quick Store verification OTP is ${otp}. It is valid for 10 minutes.`;
    const whatsappUrl =
      `https://wa.me/91${customer.phone}?text=${encodeURIComponent(message)}`;

    return NextResponse.json({
      success: true,
      otp,
      whatsappUrl,
      customerName: customer.customer_name,
      phone: customer.phone
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: 'Could not generate OTP.' },
      { status: 500 }
    );
  }
}
