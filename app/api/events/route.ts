import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `event-${crypto.randomBytes(3).toString('hex')}`;
}

function mapEvent(row: any) {
  const tiers = Array.isArray(row.ticket_tiers) ? row.ticket_tiers.map((tier: any) => ({
    id: tier.id,
    tierName: tier.tier_name,
    price: Number(tier.price || 0),
    totalQuantity: Number(tier.total_quantity || 0),
    soldQuantity: Number(tier.sold_quantity || 0),
    remaining: Math.max(0, Number(tier.total_quantity || 0) - Number(tier.sold_quantity || 0)),
    perksDescription: tier.perks_description,
  })) : [];
  return {
    id: row.id,
    artistName: row.artist_name,
    eventTitle: row.event_title,
    slug: row.slug,
    description: row.description,
    bannerUrl: row.banner_url,
    venueName: row.venue_name,
    venueAddress: row.venue_address,
    eventDate: row.event_date,
    eventTime: row.event_time,
    isAuthorizedSeller: row.is_authorized_seller !== false,
    externalInfoLabel: row.external_info_label,
    isPublished: row.is_published !== false,
    createdAt: row.created_at,
    ticketTiers: tiers,
  };
}

export async function GET(request: Request) {
  try {
    const admin = new URL(request.url).searchParams.get('admin') === '1';
    if (admin && !(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const supabase = admin ? getSupabaseAdminClient() : getSupabasePublicClient();
    let query = supabase.from('events').select('*, ticket_tiers(*)').order('event_date', { ascending: true });
    if (!admin) query = query.eq('is_published', true);
    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json((data || []).map(mapEvent));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to load events.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const eventTitle = String(body.eventTitle || '').trim();
    const artistName = String(body.artistName || '').trim();
    if (!eventTitle || !artistName) return NextResponse.json({ error: 'Artist name and event title are required.' }, { status: 400 });

    const supabase = getSupabaseAdminClient();
    const slug = String(body.slug || slugify(`${artistName}-${eventTitle}`)).trim().toLowerCase();
    const { data: event, error } = await supabase.from('events').insert([{
      artist_name: artistName,
      event_title: eventTitle,
      slug,
      description: body.description ? String(body.description).trim() : null,
      banner_url: body.bannerUrl ? String(body.bannerUrl).trim() : null,
      venue_name: body.venueName ? String(body.venueName).trim() : null,
      venue_address: body.venueAddress ? String(body.venueAddress).trim() : null,
      event_date: body.eventDate ? String(body.eventDate).trim() : null,
      event_time: body.eventTime ? String(body.eventTime).trim() : null,
      is_authorized_seller: body.isAuthorizedSeller !== false,
      external_info_label: body.externalInfoLabel ? String(body.externalInfoLabel).trim() : null,
      is_published: body.isPublished !== false,
    }]).select('*').single();
    if (error) throw error;

    const tiers = Array.isArray(body.ticketTiers) ? body.ticketTiers : [];
    if (tiers.length) {
      const { error: tierError } = await supabase.from('ticket_tiers').insert(tiers.map((tier: any) => ({
        event_id: event.id,
        tier_name: String(tier.tierName || tier.name || 'General').trim(),
        price: Math.max(0, Number(tier.price) || 0),
        total_quantity: Math.max(0, Math.floor(Number(tier.totalQuantity ?? tier.quantity) || 0)),
        sold_quantity: 0,
        perks_description: tier.perksDescription ? String(tier.perksDescription).trim() : null,
      })));
      if (tierError) throw tierError;
    }

    const { data: full } = await supabase.from('events').select('*, ticket_tiers(*)').eq('id', event.id).single();
    return NextResponse.json(mapEvent(full), { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to create event.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'Event ID is required.' }, { status: 400 });
    const supabase = getSupabaseAdminClient();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.artistName !== undefined) updates.artist_name = String(body.artistName).trim();
    if (body.eventTitle !== undefined) updates.event_title = String(body.eventTitle).trim();
    if (body.slug !== undefined) updates.slug = String(body.slug).trim().toLowerCase();
    if (body.description !== undefined) updates.description = body.description || null;
    if (body.bannerUrl !== undefined) updates.banner_url = body.bannerUrl || null;
    if (body.venueName !== undefined) updates.venue_name = body.venueName || null;
    if (body.venueAddress !== undefined) updates.venue_address = body.venueAddress || null;
    if (body.eventDate !== undefined) updates.event_date = body.eventDate || null;
    if (body.eventTime !== undefined) updates.event_time = body.eventTime || null;
    if (body.isAuthorizedSeller !== undefined) updates.is_authorized_seller = Boolean(body.isAuthorizedSeller);
    if (body.externalInfoLabel !== undefined) updates.external_info_label = body.externalInfoLabel || null;
    if (body.isPublished !== undefined) updates.is_published = Boolean(body.isPublished);
    const { error } = await supabase.from('events').update(updates).eq('id', id);
    if (error) throw error;

    if (Array.isArray(body.ticketTiers)) {
      const keepIds: string[] = [];
      for (let i = 0; i < body.ticketTiers.length; i++) {
        const tier = body.ticketTiers[i];
        const payload = {
          event_id: id,
          tier_name: String(tier.tierName || tier.name || `Tier ${i + 1}`).trim(),
          price: Math.max(0, Number(tier.price) || 0),
          total_quantity: Math.max(0, Math.floor(Number(tier.totalQuantity ?? tier.quantity) || 0)),
          perks_description: tier.perksDescription ? String(tier.perksDescription).trim() : null,
          updated_at: new Date().toISOString(),
        };
        if (tier.id) {
          keepIds.push(tier.id);
          await supabase.from('ticket_tiers').update(payload).eq('id', tier.id).eq('event_id', id);
        } else {
          const { data: inserted } = await supabase.from('ticket_tiers').insert([{ ...payload, sold_quantity: 0 }]).select('id').single();
          if (inserted?.id) keepIds.push(inserted.id);
        }
      }
      const { data: existing } = await supabase.from('ticket_tiers').select('id, sold_quantity').eq('event_id', id);
      for (const tier of existing || []) {
        if (!keepIds.includes(tier.id) && Number(tier.sold_quantity || 0) === 0) {
          await supabase.from('ticket_tiers').delete().eq('id', tier.id);
        }
      }
    }

    const { data: full } = await supabase.from('events').select('*, ticket_tiers(*)').eq('id', id).single();
    return NextResponse.json(mapEvent(full));
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to update event.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) return NextResponse.json({ error: 'Event ID is required.' }, { status: 400 });
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to delete event.' }, { status: 500 });
  }
}
