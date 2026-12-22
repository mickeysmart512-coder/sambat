import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { initializePaystackTransaction } from '@/lib/paystack';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const entityType = String(body.entityType || '').toUpperCase();
    const entityId = String(body.entityId || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const phone = String(body.phone || '').trim();
    const amount = Number(body.amount);
    const gateway = String(body.gateway || 'PAYSTACK').toUpperCase();
    if (!['BOOKING', 'TICKET'].includes(entityType) || !entityId) {
      return NextResponse.json({ error: 'A valid entity type and ID are required.' }, { status: 400 });
    }
    if (!/^\S+@\S+\.\S+$/.test(email) || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'A valid email and amount are required.' }, { status: 400 });
    }
    if (!['PAYSTACK', 'MONNIFY'].includes(gateway)) {
      return NextResponse.json({ error: 'Unsupported payment gateway.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data: existing } = await supabase
      .from('payments')
      .select('*')
      .eq('entity_type', entityType)
      .eq('entity_id', entityId)
      .eq('customer_email', email)
      .in('status', ['INITIATED', 'PENDING_VERIFICATION'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      const metadata = existing.gateway_response || {};
      if (metadata.authorizationUrl) {
        return NextResponse.json({ reference: existing.reference, authorizationUrl: metadata.authorizationUrl, accessCode: metadata.accessCode, reused: true });
      }
    }

    const reference = `${entityType === 'BOOKING' ? 'SB-BK' : 'SMBE'}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const { data: payment, error } = await supabase.from('payments').insert([{
      reference,
      entity_type: entityType,
      entity_id: entityId,
      customer_email: email,
      customer_phone: phone,
      amount,
      gateway,
      status: 'INITIATED',
      gateway_response: body.metadata && typeof body.metadata === 'object' ? body.metadata : {},
    }]).select('*').single();
    if (error) throw error;

    if (gateway === 'MONNIFY') {
      const transactionReference = process.env.MONNIFY_TRANSACTION_REFERENCE;
      if (!transactionReference) {
        await supabase.from('payments').update({ status: 'FAILED', gateway_response: { error: 'MONNIFY_TRANSACTION_REFERENCE is not configured.' } }).eq('id', payment.id);
        return NextResponse.json({ error: 'Monnify checkout is not configured.' }, { status: 503 });
      }
      return NextResponse.json({
        reference,
        authorizationUrl: null,
        monnifyCheckoutUrl: `https://sandbox.monnify.com/checkout/initialize?transactionReference=${encodeURIComponent(transactionReference)}&paymentReference=${encodeURIComponent(reference)}&amount=${encodeURIComponent(amount)}&customerEmail=${encodeURIComponent(email)}&customerName=${encodeURIComponent(String(body.customerName || 'Customer'))}`,
      });
    }

    const url = new URL(request.url);
    const origin = process.env.NEXT_PUBLIC_SITE_URL || `${url.protocol}//${url.host}`;
    const callbackUrl = body.callbackUrl ? String(body.callbackUrl) : `${origin}/${entityType === 'BOOKING' ? 'my-access' : 'my-access'}`;
    const paystack = await initializePaystackTransaction({
      email,
      amountNaira: amount,
      currency: 'NGN',
      reference,
      callbackUrl,
      metadata: { entityType, entityId, phone, ...(body.metadata || {}) },
    });
    await supabase.from('payments').update({
      status: 'PENDING_VERIFICATION',
      gateway_response: { ...(body.metadata || {}), authorizationUrl: paystack.authorizationUrl, accessCode: paystack.accessCode },
    }).eq('id', payment.id);

    return NextResponse.json({ reference: paystack.reference, authorizationUrl: paystack.authorizationUrl, accessCode: paystack.accessCode });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to initialize payment.' }, { status: 500 });
  }
}
