
import { NextResponse } from 'next/server';
import { db } from '@/lib/supabase';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = await request.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').replace(/\D/g, '').slice(-10);

    if (name.length < 2 || phone.length !== 10) {
      return NextResponse.json(
        { error: 'Enter a valid name and 10-digit WhatsApp number.' },
        { status: 400 }
      );
    }

    const supabase = db();

    const { data: recent } = await supabase
      .from('phone_verification_requests')
      .select('id')
      .eq('phone', phone)
      .gte('created_at', new Date(Date.now() - 60 * 1000).toISOString())
      .limit(1);

    if (recent?.length) {
      return NextResponse.json(
        { error: 'Request already submitted. Please wait one minute.' },
        { status: 429 }
      );
    }

    const { error } = await supabase
      .from('phone_verification_requests')
      .insert({
        phone,
        customer_name: name,
        request_status: 'pending',
        otp_code: null,
        expires_at: null,
        attempts: 0,
        verified_at: null
      });

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Request submitted. Admin will send your WhatsApp OTP.'
    });
  } catch (error) {
    console.error('Phone OTP request error:', error);
    return NextResponse.json(
      { error: 'Could not submit request. Please try again.' },
      { status: 500 }
    );
  }
}
