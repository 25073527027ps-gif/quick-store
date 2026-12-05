import { NextResponse } from 'next/server';
import { randomInt, randomBytes, scryptSync } from 'crypto';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const bad = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

function hashOtp(otp) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(otp, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export async function POST(req) {
  try {
    const adminKey = req.headers.get('x-admin-key');

    if (
      !process.env.ADMIN_PASSWORD ||
      adminKey !== process.env.ADMIN_PASSWORD
    ) {
      return bad('गलत Admin Password', 401);
    }

    const { phone, name } = await req.json();

    if (!/^[6-9]\d{9}$/.test(String(phone || ''))) {
      return bad('सही 10 अंकों का मोबाइल नंबर डालें।');
    }

    const otp = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

    const s = db();

    const { error } = await s
      .from('phone_verification_requests')
      .insert({
        phone: String(phone),
        otp_code: hashOtp(otp),
        expires_at: expiresAt,
        attempts: 0
      });

    if (error) throw error;

    const message =
      `Quick Store verification OTP: ${otp}. ` +
      `This OTP expires in 10 minutes. Do not share it with anyone else.`;

    const whatsappUrl =
      `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`;

    return NextResponse.json({
      success: true,
      otp,
      whatsappUrl,
      expiresAt
    });

  } catch (error) {
    return bad(error.message || 'OTP नहीं बन पाया।', 500);
  }
}
