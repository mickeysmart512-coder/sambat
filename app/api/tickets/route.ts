import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code')?.trim().toUpperCase();
    const ref = searchParams.get('ref')?.trim().toUpperCase();
    const emailParam = searchParams.get('email')?.trim().toLowerCase();
    const tourId = searchParams.get('tourId')?.trim();

    const admin = getSupabaseAdminClient();

    // 1. Lookup single ticket by ticket code (gate check / buyer pass view)
    if (code) {
      const { data: ticket, error } = await admin
        .from('tickets')
        .select('*, tour:tours(*), order:orders(reference, amount, currency, status, paid_at, created_at)')
        .eq('ticket_code', code)
        .maybeSingle();

      if (error) throw error;
      if (!ticket) {
        return NextResponse.json({ error: 'Ticket code not found.' }, { status: 404 });
      }
      return NextResponse.json(ticket);
    }

    // 2. Buyer lookup by Order Reference + Email
    if (ref && emailParam) {
      const { data: order, error: orderError } = await admin
        .from('orders')
        .select('*, tour:tours(*), items:order_items(*)')
        .eq('reference', ref)
        .ilike('email', emailParam)
        .maybeSingle();

      if (orderError) throw orderError;
      if (!order) {
        return NextResponse.json({ error: 'No matching ticket order found for that reference and email.' }, { status: 404 });
      }

      const { data: tickets, error: ticketsError } = await admin
        .from('tickets')
        .select('*')
        .eq('order_id', order.id)
        .order('created_at', { ascending: true });

      if (ticketsError) throw ticketsError;
      return NextResponse.json({ order, tickets: tickets || [] });
    }

    // 3. Authenticated user's own tickets (/dashboard)
    const serverSupabase = await createServerSupabaseClient();
    const { data: authData } = await serverSupabase.auth.getUser();
    const userEmail = authData?.user?.email?.toLowerCase();
    const adminUser = await isAdmin();

    if (adminUser) {
      let query = admin
        .from('tickets')
        .select('*, tour:tours(*), order:orders(reference, amount, currency, status)')
        .order('created_at', { ascending: false });
      if (tourId) query = query.eq('tour_id', tourId);
      const { data, error } = await query;
      if (error) throw error;
      return NextResponse.json(data || []);
    }

    if (userEmail) {
      const { data, error } = await admin
        .from('tickets')
        .select('*, tour:tours(*), order:orders(reference, amount, currency, status, paid_at)')
        .ilike('holder_email', userEmail)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return NextResponse.json(data || []);
    }

    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  } catch (error: any) {
    console.error('Fetch tickets error:', error);
    return NextResponse.json({ error: 'Failed to load tickets.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = body.id ? String(body.id) : null;
    const ticketCode = body.ticketCode ? String(body.ticketCode).trim().toUpperCase() : null;
    const status = String(body.status || 'CHECKED_IN').toUpperCase();

    if (!['VALID', 'CHECKED_IN', 'CANCELLED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid ticket status.' }, { status: 400 });
    }

    const admin = getSupabaseAdminClient();
    let existingQuery = admin.from('tickets').select('*, tour:tours(*)');
    if (id) existingQuery = existingQuery.eq('id', id);
    else if (ticketCode) existingQuery = existingQuery.eq('ticket_code', ticketCode);
    else return NextResponse.json({ error: 'Ticket ID or ticket code is required.' }, { status: 400 });

    const { data: existing, error: findError } = await existingQuery.maybeSingle();
    if (findError) throw findError;
    if (!existing) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

    if (status === 'CHECKED_IN' && existing.status === 'CHECKED_IN') {
      return NextResponse.json(
        { error: `Ticket ${existing.ticket_code} was already checked in at ${existing.checked_in_at}.`, ticket: existing },
        { status: 409 }
      );
    }

    if (status === 'CHECKED_IN' && existing.status === 'CANCELLED') {
      return NextResponse.json(
        { error: `Ticket ${existing.ticket_code} is CANCELLED and cannot be admitted.`, ticket: existing },
        { status: 400 }
      );
    }

    const { data: updated, error: updateError } = await admin
      .from('tickets')
      .update({
        status,
        checked_in_at: status === 'CHECKED_IN' ? new Date().toISOString() : null,
      })
      .eq('id', existing.id)
      .select('*, tour:tours(*)')
      .single();

    if (updateError) throw updateError;
    return NextResponse.json(updated);
  } catch (error: any) {
    console.error('Update ticket error:', error);
    return NextResponse.json({ error: 'Failed to update ticket status.' }, { status: 500 });
  }
}
