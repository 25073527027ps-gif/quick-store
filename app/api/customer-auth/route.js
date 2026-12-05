import { NextResponse } from 'next/server';
import { timingSafeEqual, scryptSync } from 'crypto';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const bad = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

function verifyOtp(otp, stored) {
  try {
    const [salt, savedHash] = String(stored).split(':');

    if (!salt || !savedHash) return false;

    const enteredHash = scryptSync(String(otp), salt, 64);
    const savedBuffer = Buffer.from(savedHash, 'hex');

    return (
      enteredHash.length === savedBuffer.length &&
      timingSafeEqual(enteredHash, savedBuffer)
    );
  } catch {
    return false;
  }
}

export async function POST(req) {
  try {
    const {
      name,
      phone,
      email,
      password,
      otp
    } = await req.json();

    if (!String(name || '').trim()) {
      return bad('अपना नाम भरें।');
    }

    if (!/^[6-9]\d{9}$/.test(String(phone || ''))) {
      return bad('सही मोबाइल नंबर डालें।');
    }

    if (!/^\S+@\S+\.\S+$/.test(String(email || ''))) {
      return bad('सही Email डालें।');
    }

    if (String(password || '').length < 8) {
      return bad('Password कम से कम 8 अक्षरों का होना चाहिए।');
    }

    if (!/^\d{6}$/.test(String(otp || ''))) {
      return bad('6 अंकों का OTP डालें।');
    }

    const s = db();

    const { data: request, error: otpError } = await s
      .from('phone_verification_requests')
      .select('*')
      .eq('phone', String(phone))
      .is('verified_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpError) throw otpError;

    if (!request) {
      return bad('इस नंबर के लिए OTP नहीं मिला। नया OTP बनवाएँ।');
    }

    if (new Date(request.expires_at).getTime() < Date.now()) {
      return bad('OTP Expire हो गया है। नया OTP बनवाएँ।');
    }

    if (Number(request.attempts) >= 5) {
      return bad('OTP की कोशिशों की सीमा पूरी हो गई। नया OTP बनवाएँ।');
    }

    if (!verifyOtp(otp, request.otp_code)) {
      await s
        .from('phone_verification_requests')
        .update({ attempts: Number(request.attempts) + 1 })
        .eq('id', request.id);

      return bad('गलत OTP। दोबारा जाँचें।');
    }

    const { data: created, error: createError } =
      await s.auth.admin.createUser({
        email: String(email).trim().toLowerCase(),
        password: String(password),
        email_confirm: true,
        user_metadata: {
          full_name: String(name).trim()
        }
      });

    if (createError) {
      return bad(createError.message);
    }

    const { error: profileError } = await s
      .from('customer_profiles')
      .insert({
        user_id: created.user.id,
        full_name: String(name).trim(),
        phone: String(phone),
        phone_verified: true
      });

    if (profileError) {
      await s.auth.admin.deleteUser(created.user.id);
      throw profileError;
    }

    await s
      .from('phone_verification_requests')
      .update({ verified_at: new Date().toISOString() })
      .eq('id', request.id);

    return NextResponse.json({
      success: true,
      message: 'Account बन गया। अब Email और Password से Login करें।'
    });

  } catch (error) {
    return bad(error.message || 'Account नहीं बन पाया।', 500);
  }
}
