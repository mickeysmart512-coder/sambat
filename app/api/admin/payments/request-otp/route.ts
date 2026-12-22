import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const paymentId = String(body.paymentId || '').trim();
    if (!paymentId) return NextResponse.json({ error: 'Payment ID is required.' }, { status: 400 });
    const supabase = getSupabaseAdminClient();
    const [{ data: payment }, { data: settings }] = await Promise.all([
      supabase.from('payments').select('*').eq('id', paymentId).maybeSingle(),
      supabase.from('platform_settings').select('admin_notification_email').eq('id', true).maybeSingle(),
    ]);
    if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
    if (payment.status === 'CONFIRMED') return NextResponse.json({ error: 'Payment is already confirmed.' }, { status: 409 });

    const adminEmail = settings?.admin_notification_email || process.env.ADMIN_NOTIFICATION_EMAIL;
    if (!adminEmail) return NextResponse.json({ error: 'ADMIN_NOTIFICATION_EMAIL is not configured.' }, { status: 503 });

    await supabase.from('admin_otp_codes').update({ is_used: true }).eq('target_payment_id', paymentId).eq('is_used', false);
    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const { error } = await supabase.from('admin_otp_codes').insert([{
      admin_email: adminEmail,
      otp_hash: otpHash,
      action_type: 'MANUAL_PAYMENT_CONFIRM',
      target_payment_id: paymentId,
      expires_at: expiresAt,
      is_used: false,
    }]);
    if (error) throw error;

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'RESEND_API_KEY is not configured for OTP email delivery.' }, { status: 503 });
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.ADMIN_EMAIL_FROM || process.env.TICKET_EMAIL_FROM || 'DJ Sambat HQ <noreply@djsambat.com>',
        to: [adminEmail],
        subject: `6-digit payment confirmation OTP - ${payment.reference}`,
        html: `<h2>Manual Payment Confirmation</h2><p>Payment: <strong>${payment.reference}</strong></p><p>Amount: <strong>₦${Number(payment.amount).toLocaleString()}</strong></p><p style="font-size:28px"><strong>${otp}</strong></p><p>This code expires in 10 minutes.</p>`,
      }),
    });
    if (!emailResponse.ok) {
      const details = await emailResponse.text();
      return NextResponse.json({ error: `OTP email delivery failed: ${details}` }, { status: 502 });
    }

    return NextResponse.json({ success: true, adminEmail, expiresAt });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to send OTP.' }, { status: 500 });
  }
}
