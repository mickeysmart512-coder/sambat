import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const code = String(body.ticketCode || body.code || '').trim().toUpperCase();
  if (!code) return NextResponse.json({ error: 'Ticket code is required.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();
  const { data: ticket, error } = await supabase
    .from('tickets')
    .select('*, event:events(*), tier:ticket_tiers(*)')
    .eq('ticket_code', code)
    .maybeSingle();
  if (error) throw error;
  if (!ticket) return NextResponse.json({ error: 'Ticket code not found.' }, { status: 404 });
  if (ticket.payment_status && ticket.payment_status !== 'CONFIRMED') return NextResponse.json({ error: 'Ticket payment is not confirmed.' }, { status: 402, });
  if (ticket.check_in_status === 'CHECKED_IN') return NextResponse.json({ error: `Already checked in at ${ticket.checked_in_at || 'the gate'}.`, ticket }, { status: 409 });
  if (ticket.check_in_status === 'CANCELLED' || ticket.status === 'CANCELLED') return NextResponse.json({ error: 'This ticket has been cancelled.' }, { status: 400 });
  const { data: updated, error: updateError } = await supabase
    .from('tickets')
    .update({ check_in_status: 'CHECKED_IN', checked_in_at: new Date().toISOString(), status: 'CHECKED_IN' })
    .eq('id', ticket.id)
    .eq('check_in_status', 'VALID')
    .select('*, event:events(*), tier:ticket_tiers(*)')
    .maybeSingle();
  if (updateError) throw updateError;
  if (!updated) return NextResponse.json({ error: 'Duplicate scan: ticket was already checked in.' }, { status: 409 });
  return NextResponse.json({ success: true, ticket: updated });
}
