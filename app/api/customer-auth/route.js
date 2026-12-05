
import { NextResponse } from 'next/server';
import { timingSafeEqual, scryptSync } from 'crypto';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

const bad = (message, status = 400) =>
  NextResponse.json({ error: message }, { status });

function verifyOtp(otp, stored) {
  try {
    const [salt, savedHash] = String(stored || '').split(':');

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
    const { name, phone, email, password, otp } = await req.json();

    const cleanName = String(name || '').trim();
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (cleanName.length < 2) {
      return bad('अपना सही नाम भरें।');
    }

    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      return bad('सही 10 अंकों का मोबाइल नंबर डालें।');
    }

    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return bad('सही Email डालें।');
    }

    if (cleanPassword.length < 8) {
      return bad('Password कम से कम 8 अक्षरों का होना चाहिए।');
    }

    if (!/^\d{6}$/.test(String(otp || ''))) {
      return bad('6 अंकों का OTP डालें।');
    }

    const supabase = db();

    // केवल Admin द्वारा approved OTP ही स्वीकार होगा।
    const { data: otpRequest, error: otpError } = await supabase
      .from('phone_verification_requests')
      .select('*')
      .eq('phone', cleanPhone)
      .eq('request_status', 'approved')
      .is('verified_at', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (otpError) throw otpError;

    if (!otpRequest || !otpRequest.otp_code) {
      return bad('इस नंबर के लिए Admin द्वारा OTP जारी नहीं हुआ है।');
    }

    if (
      !otpRequest.expires_at ||
      new Date(otpRequest.expires_at).getTime() < Date.now()
    ) {
      return bad('OTP Expire हो गया है। नया OTP बनवाएँ।');
    }

    if (Number(otpRequest.attempts) >= 5) {
      return bad('OTP की कोशिशों की सीमा पूरी हो गई। नया OTP बनवाएँ।');
    }

    if (!verifyOtp(otp, otpRequest.otp_code)) {
      await supabase
        .from('phone_verification_requests')
        .update({ attempts: Number(otpRequest.attempts) + 1 })
        .eq('id', otpRequest.id);

      return bad('गलत OTP। दोबारा जाँचें।');
    }

    // OTP सही है, अब Customer Auth Account बनाएँ।
    const { data: created, error: createError } =
      await supabase.auth.admin.createUser({
        email: cleanEmail,
        password: cleanPassword,
        email_confirm: true,
        user_metadata: {
          full_name: cleanName
        }
      });

    if (createError) {
      return bad(createError.message);
    }

    // Customer Profile बनाएँ।
    const { error: profileError } = await supabase
      .from('customer_profiles')
      .insert({
        user_id: created.user.id,
        full_name: cleanName,
        phone: cleanPhone,
        phone_verified: true
      });

    if (profileError) {
      await supabase.auth.admin.deleteUser(created.user.id);
      throw profileError;
    }

    // OTP को दोबारा इस्तेमाल होने से रोकें।
    const { error: verifyError } = await supabase
      .from('phone_verification_requests')
      .update({
        verified_at: new Date().toISOString(),
        request_status: 'verified',
        otp_code: null
      })
      .eq('id', otpRequest.id)
      .eq('request_status', 'approved')
      .is('verified_at', null);

    if (verifyError) {
      await supabase.auth.admin.deleteUser(created.user.id);
      await supabase
        .from('customer_profiles')
        .delete()
        .eq('user_id', created.user.id);

      throw verifyError;
    }

    return NextResponse.json({
      success: true,
      message: 'Account बन गया। अब Email और Password से Login करें।'
    });

  } catch (error) {
    console.error('Customer account error:', error);

    return bad(
      error.message || 'Account नहीं बन पाया। दोबारा कोशिश करें।',
      500
    );
  }
}
