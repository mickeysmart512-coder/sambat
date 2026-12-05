import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { notificationChannel } from '@/lib/notifications';

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const { id } = await context.params;
    const supabase = getSupabaseAdminClient();
    const { data: order, error } = await supabase
      .from('orders')
      .select('*, tour:tours(*), items:order_items(*)')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!order || (order.status !== 'PAID' && order.status !== 'FULFILLED')) {
      return NextResponse.json({ error: 'Only paid orders can trigger a notification resend.' }, { status: 400 });
    }

    await notificationChannel().send({
      reference: order.reference,
      buyerName: order.buyer_name,
      phone: order.phone,
      email: order.email,
      show: order.tour ? `${order.tour.city} — ${order.tour.venue}` : order.tour_id,
      items: (order.items || []).map((item: any) => `${item.quantity}x ${item.tier_name}`).join(', '),
      amount: Number(order.amount),
      currency: order.currency,
      timestamp: new Date(order.created_at),
    });

    return NextResponse.json({ ok: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || 'Notification resend failed.' },
      { status: 502 }
    );
  }
}
