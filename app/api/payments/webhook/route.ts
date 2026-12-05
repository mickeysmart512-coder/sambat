import { NextResponse } from 'next/server';
import { verifyPaystackWebhookSignature, type PaystackVerificationData } from '@/lib/paystack';
import { fulfillPaidOrder, releaseFailedOrderInventory } from '@/lib/ticketing-server';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-paystack-signature');

    if (!verifyPaystackWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const event = payload?.event;
    const data = payload?.data as PaystackVerificationData | undefined;

    if (!data?.reference) {
      return NextResponse.json({ received: true });
    }

    if (event === 'charge.success') {
      await fulfillPaidOrder(data.reference, data);
    } else if (event === 'charge.failed') {
      await releaseFailedOrderInventory(data.reference, 'FAILED');
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Paystack webhook error:', error);
    return NextResponse.json(
      { error: error?.message || 'Webhook processing error.' },
      { status: 500 }
    );
  }
}
