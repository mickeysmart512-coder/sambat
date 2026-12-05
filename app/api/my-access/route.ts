import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams.get('q')?.trim().toLowerCase();
  if (!search) return NextResponse.json({ error: 'Enter an email, phone, or reference code.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();

  const [{ data: bookings }, { data: tickets }, { data: payments }] = await Promise.all([
    supabase.from('bookings').select('*').or(`client_email.ilike.%${search}%,client_phone.ilike.%${search}%,booking_ref.ilike.%${search}%,reference.ilike.%${search}%`).order('created_at', { ascending: false }).limit(100),
    supabase.from('tickets').select('*, event:events(*), tier:ticket_tiers(*)').or(`buyer_email.ilike.%${search}%,buyer_phone.ilike.%${search}%,ticket_code.ilike.%${search}%,order_ref.ilike.%${search}%`).order('created_at', { ascending: false }).limit(100),
    supabase.from('payments').select('*').or(`reference.ilike.%${search}%,customer_email.ilike.%${search}%,customer_phone.ilike.%${search}%`).order('created_at', { ascending: false }).limit(100),
  ]);

  const mappedBookings = (bookings || []).map((booking: any) => ({
    id: booking.id,
    reference: booking.booking_ref || booking.reference,
    clientName: booking.client_name || booking.full_name,
    clientEmail: booking.client_email || booking.email,
    clientPhone: booking.client_phone || booking.phone,
    eventType: booking.event_type,
    eventDate: booking.event_date,
    eventTime: booking.event_time,
    finalAmount: Number(booking.final_amount ?? booking.total_price ?? 0),
    paymentStatus: booking.payment_status || (booking.status === 'CONFIRMED' ? 'CONFIRMED' : 'PENDING'),
    bookingStatus: booking.booking_status || booking.status,
  }));
  const mappedTickets = (tickets || []).map((ticket: any) => ({
    id: ticket.id,
    ticketCode: ticket.ticket_code,
    orderRef: ticket.order_ref,
    buyerName: ticket.buyer_name,
    buyerEmail: ticket.buyer_email,
    buyerPhone: ticket.buyer_phone,
    quantity: ticket.quantity,
    totalAmount: Number(ticket.total_amount || 0),
    paymentStatus: ticket.payment_status,
    checkInStatus: ticket.check_in_status,
    qrPayload: `${process.env.NEXT_PUBLIC_SITE_URL || ''}/tickets?code=${encodeURIComponent(ticket.ticket_code)}`,
    event: ticket.event,
  }));
  return NextResponse.json({ bookings: mappedBookings, tickets: mappedTickets, payments: payments || [] });
}
