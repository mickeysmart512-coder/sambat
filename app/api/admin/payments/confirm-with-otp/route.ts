import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { issuePaymentEntity, sendConfirmationEmail } from '@/lib/payment-confirmation';

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const paymentId = String(body.paymentId || '').trim();
    const otp = String(body.otp || '').trim();
    const notes = String(body.notes || '').trim().slice(0, 2000);
    if (!paymentId || !/^\d{6}$/.test(otp)) return NextResponse.json({ error: 'Payment ID and a 6-digit OTP are required.' }, { status: 400 });

    const supabase = getSupabaseAdminClient();
    const otpHash = crypto.createHash('sha256').update(otp).digest('hex');
    const { data: otpRow, error: otpError } = await supabase
      .from('admin_otp_codes')
      .select('*')
      .eq('target_payment_id', paymentId)
      .eq('otp_hash', otpHash)
      .eq('is_used', false)
      .eq('action_type', 'MANUAL_PAYMENT_CONFIRM')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (otpError) throw otpError;
    if (!otpRow) return NextResponse.json({ error: 'OTP is invalid, expired, or already used.' }, { status: 401 });

    const { data: payment, error: paymentError } = await supabase.from('payments').select('*').eq('id', paymentId).maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });

    const { error: useError } = await supabase.from('admin_otp_codes').update({ is_used: true }).eq('id', otpRow.id).eq('is_used', false);
    if (useError) throw useError;

    const result = await issuePaymentEntity(payment, 'ADMIN_OTP');
    await supabase.from('payment_audit_logs').insert([{
      payment_id: payment.id,
      admin_email: otpRow.admin_email,
      action: 'MANUAL_PAYMENT_CONFIRM',
      notes: notes || 'Confirmed manually after verified Email OTP.',
    }]);

    const html = payment.entity_type === 'TICKET'
      ? `<h2>Payment Successfully Confirmed</h2><p>Reference: ${payment.reference}</p>${result.tickets.map((ticket: any) => `<p><strong>${ticket.ticket_code}</strong></p>`).join('')}`
      : `<h2>Booking Payment Confirmed</h2><p>Reference: ${payment.reference}</p><p>Your booking is now confirmed.</p>`;
    await sendConfirmationEmail(payment.customer_email, 'DJ Sambat - Payment Confirmed', html);

    return NextResponse.json({ success: true, paymentStatus: 'CONFIRMED', ...result });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to confirm payment.' }, { status: 500 });
  }
}
