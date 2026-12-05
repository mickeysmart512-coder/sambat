import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

function mapTourRow(row: any) {
  const tiers = Array.isArray(row.ticket_tiers)
    ? [...row.ticket_tiers]
        .sort((a: any, b: any) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((t: any) => ({
          id: t.id,
          tourId: t.tour_id,
          name: t.name,
          description: t.description,
          perks: t.perks,
          imageUrl: t.image_url,
          price: Number(t.price || 0),
          quantity: Number(t.quantity || 0),
          sold: Number(t.sold || 0),
          perOrderLimit: t.per_order_limit,
          sortOrder: Number(t.sort_order || 0),
        }))
    : [];

  return {
    id: row.id,
    date: row.date,
    dateTime: row.date_time,
    city: row.city,
    venue: row.venue,
    status: row.status,
    ticketingEnabled: row.ticketing_enabled !== false,
    ticketMode: row.ticket_mode || 'PLATFORM_DEFAULT',
    ticketImageUrl: row.ticket_image_url || null,
    currency: row.currency || 'NGN',
    saleStartsAt: row.sale_starts_at,
    saleEndsAt: row.sale_ends_at,
    perOrderLimit: Number(row.per_order_limit || 6),
    soldOutMessage: row.sold_out_message || 'This show is currently sold out.',
    ticketTiers: tiers,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  try {
    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase
      .from('tours')
      .select('*, ticket_tiers(*)')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json((data || []).map(mapTourRow));
  } catch (error: any) {
    console.error('Fetch tours error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to fetch tours.' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const date = String(body.date || '').trim();
    const city = String(body.city || '').trim();
    const venue = String(body.venue || '').trim();
    if (!date || !city || !venue) {
      return NextResponse.json({ error: 'Date, city, and venue are required.' }, { status: 400 });
    }

    const ticketMode = body.ticketMode === 'EVENT_TICKET' ? 'EVENT_TICKET' : 'PLATFORM_DEFAULT';
    const ticketImageUrl = body.ticketImageUrl ? String(body.ticketImageUrl).trim() : null;
    const rawTiers = Array.isArray(body.ticketTiers) ? body.ticketTiers : [];

    const supabase = getSupabaseAdminClient();

    let tiersToInsert = rawTiers
      .map((tier: any, index: number) => ({
        name: String(tier.name || 'Regular Pass').trim(),
        description: tier.description ? String(tier.description).trim() : null,
        perks: tier.perks ? String(tier.perks).trim() : null,
        image_url: tier.imageUrl ? String(tier.imageUrl).trim() : ticketImageUrl,
        price: Math.max(0, Number(tier.price) || 0),
        quantity: Math.max(1, Math.floor(Number(tier.quantity) || 100)),
        per_order_limit: tier.perOrderLimit ? Math.max(1, Number(tier.perOrderLimit)) : null,
        sort_order: index,
      }))
      .filter((t: any) => t.name && t.price > 0);

    if (ticketMode === 'EVENT_TICKET' && tiersToInsert.length === 0) {
      return NextResponse.json(
        { error: 'Event Ticket mode requires at least one ticket tier with a price above 0.' },
        { status: 400 }
      );
    }

    // In PLATFORM_DEFAULT mode, auto-provision standard platform tiers from settings if none supplied
    if (ticketMode === 'PLATFORM_DEFAULT' && tiersToInsert.length === 0) {
      const { data: settingsRows } = await supabase
        .from('settings')
        .select('key, value')
        .in('key', ['default_ticket_regular_price', 'default_ticket_vip_price']);
      const map = Object.fromEntries((settingsRows || []).map((r: any) => [r.key, r.value]));
      const regularPrice = Math.max(500, Number(map.default_ticket_regular_price || 10000));
      const vipPrice = Math.max(regularPrice, Number(map.default_ticket_vip_price || 25000));
      tiersToInsert = [
        {
          name: 'Regular Pass',
          description: 'Standard general admission pass.',
          perks: 'Entry to main floor',
          image_url: null,
          price: regularPrice,
          quantity: 200,
          per_order_limit: null,
          sort_order: 0,
        },
        {
          name: 'VIP Experience',
          description: 'Priority access & VIP viewing zone.',
          perks: 'Fast-track entry + VIP lounge access',
          image_url: null,
          price: vipPrice,
          quantity: 50,
          per_order_limit: null,
          sort_order: 1,
        },
      ];
    }

    const { data: createdTour, error: tourError } = await supabase
      .from('tours')
      .insert([
        {
          date,
          date_time: body.dateTime ? new Date(body.dateTime).toISOString() : null,
          city,
          venue,
          status: ['TICKETS', 'LIVE', 'SOLD OUT'].includes(body.status) ? body.status : 'TICKETS',
          ticketing_enabled: body.ticketingEnabled !== false,
          ticket_mode: ticketMode,
          ticket_image_url: ticketImageUrl,
          currency: String(body.currency || 'NGN').toUpperCase(),
          sale_starts_at: body.saleStartsAt ? new Date(body.saleStartsAt).toISOString() : null,
          sale_ends_at: body.saleEndsAt ? new Date(body.saleEndsAt).toISOString() : null,
          per_order_limit: Math.max(1, Number(body.perOrderLimit) || 6),
          sold_out_message: body.soldOutMessage || 'This show is currently sold out.',
        },
      ])
      .select()
      .single();

    if (tourError) throw tourError;

    const { error: tiersError } = await supabase
      .from('ticket_tiers')
      .insert(tiersToInsert.map((tier: any) => ({ ...tier, tour_id: createdTour.id })));

    if (tiersError) throw tiersError;

    const { data: fullTour } = await supabase
      .from('tours')
      .select('*, ticket_tiers(*)')
      .eq('id', createdTour.id)
      .single();

    return NextResponse.json(mapTourRow(fullTour), { status: 201 });
  } catch (error: any) {
    console.error('Create tour error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to save tour.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Tour ID is required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body.date !== undefined) updates.date = String(body.date).trim();
    if (body.dateTime !== undefined) updates.date_time = body.dateTime ? new Date(body.dateTime).toISOString() : null;
    if (body.city !== undefined) updates.city = String(body.city).trim();
    if (body.venue !== undefined) updates.venue = String(body.venue).trim();
    if (body.status !== undefined && ['TICKETS', 'LIVE', 'SOLD OUT'].includes(body.status)) updates.status = body.status;
    if (body.ticketingEnabled !== undefined) updates.ticketing_enabled = Boolean(body.ticketingEnabled);
    if (body.ticketMode !== undefined) {
      updates.ticket_mode = body.ticketMode === 'EVENT_TICKET' ? 'EVENT_TICKET' : 'PLATFORM_DEFAULT';
    }
    if (body.ticketImageUrl !== undefined) updates.ticket_image_url = body.ticketImageUrl || null;
    if (body.currency !== undefined) updates.currency = String(body.currency).toUpperCase();
    if (body.perOrderLimit !== undefined) updates.per_order_limit = Math.max(1, Number(body.perOrderLimit) || 6);
    if (body.soldOutMessage !== undefined) updates.sold_out_message = body.soldOutMessage;

    const { error: updateError } = await supabase.from('tours').update(updates).eq('id', id);
    if (updateError) throw updateError;

    // Synchronize ticket tiers if passed
    if (Array.isArray(body.ticketTiers)) {
      const existingIds: string[] = [];
      for (let i = 0; i < body.ticketTiers.length; i++) {
        const t = body.ticketTiers[i];
        const tierPayload = {
          tour_id: id,
          name: String(t.name || 'Pass').trim(),
          description: t.description ? String(t.description).trim() : null,
          perks: t.perks ? String(t.perks).trim() : null,
          image_url: t.imageUrl ? String(t.imageUrl).trim() : null,
          price: Math.max(0, Number(t.price) || 0),
          quantity: Math.max(0, Math.floor(Number(t.quantity) || 0)),
          per_order_limit: t.perOrderLimit ? Math.max(1, Number(t.perOrderLimit)) : null,
          sort_order: i,
          updated_at: new Date().toISOString(),
        };

        if (t.id) {
          existingIds.push(t.id);
          await supabase.from('ticket_tiers').update(tierPayload).eq('id', t.id).eq('tour_id', id);
        } else {
          const { data: inserted } = await supabase
            .from('ticket_tiers')
            .insert([tierPayload])
            .select('id')
            .single();
          if (inserted?.id) existingIds.push(inserted.id);
        }
      }

      // Delete tiers removed in UI only if they have 0 sold tickets
      const { data: currentTiers } = await supabase
        .from('ticket_tiers')
        .select('id, sold')
        .eq('tour_id', id);
      for (const ct of currentTiers || []) {
        if (!existingIds.includes(ct.id) && Number(ct.sold || 0) === 0) {
          await supabase.from('ticket_tiers').delete().eq('id', ct.id);
        }
      }
    }

    const { data: updatedTour } = await supabase
      .from('tours')
      .select('*, ticket_tiers(*)')
      .eq('id', id)
      .single();

    return NextResponse.json(mapTourRow(updatedTour));
  } catch (error: any) {
    console.error('Update tour error:', error);
    return NextResponse.json(
      { error: error?.message || 'Failed to update tour.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await request.json();
    if (!id) {
      return NextResponse.json({ error: 'Tour ID is required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from('tours').delete().eq('id', String(id));
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete tour error:', error);
    return NextResponse.json(
      { error: error?.message || 'Cannot delete tour that already has paid orders.' },
      { status: 400 }
    );
  }
}
