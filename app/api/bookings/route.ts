import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { SITE_CONFIG } from '@/src/config/site';

function mapBooking(row: any) {
  return {
    id: row.id,
    reference: row.booking_ref || row.reference,
    bookingRef: row.booking_ref || row.reference,
    fullName: row.client_name || row.full_name,
    email: row.client_email || row.email,
    phone: row.client_phone || row.phone,
    eventDate: row.event_date,
    eventTime: row.event_time,
    eventType: row.event_type,
    state: row.venue_address || row.state,
    location: row.venue_address || row.location,
    venue: row.venue_name || row.venue,
    venueName: row.venue_name,
    venueAddress: row.venue_address,
    venuePlaceId: row.venue_place_id,
    venueLat: row.venue_lat,
    venueLng: row.venue_lng,
    isManualAddress: row.is_manual_address,
    durationHours: row.duration_hours,
    message: row.message,
    totalPrice: Number(row.final_amount ?? row.total_price ?? 0),
    standardAmount: Number(row.standard_amount ?? row.total_price ?? 0),
    isNegotiated: row.applied_unlock_code ? true : Boolean(row.is_negotiated),
    agreedPrice: row.final_amount !== undefined ? Number(row.final_amount) : (row.agreed_price !== null ? Number(row.agreed_price) : null),
    negotiationCode: row.applied_unlock_code || row.negotiation_code || null,
    status: row.booking_status || row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function GET() {
  try {
    const adminUser = await isAdmin();
    if (adminUser) {
      const supabaseAdmin = getSupabaseAdminClient();
      const { data, error } = await supabaseAdmin
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return NextResponse.json((data || []).map(mapBooking));
    }

    const serverSupabase = await createServerSupabaseClient();
    const { data: authData } = await serverSupabase.auth.getUser();
    const userEmail = authData?.user?.email?.toLowerCase();

    if (!userEmail) {
      return NextResponse.json([]);
    }

    const supabaseAdmin = getSupabaseAdminClient();
    const { data, error } = await supabaseAdmin
      .from('bookings')
      .select('*')
      .ilike('email', userEmail)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return NextResponse.json((data || []).map(mapBooking));
  } catch (error: any) {
    console.error('Fetch bookings error:', error);
    return NextResponse.json({ error: 'Bookings are temporarily unavailable.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName = String(body.fullName || body.clientName || '').trim();
    const email = String(body.email || body.clientEmail || '').trim().toLowerCase();
    const phone = String(body.phone || body.clientPhone || '').trim();
    const eventDate = String(body.eventDate || '').trim();
    const eventTime = String(body.eventTime || '').trim();
    const eventType = String(body.eventType || 'wedding').trim().toLowerCase();
    const state = String(body.state || '').trim();
    const location = String(body.location || body.venueAddress || '').trim();
    const venueName = String(body.venueName || body.venue || '').trim();
    const venueAddress = String(body.venueAddress || body.location || '').trim();
    const venuePlaceId = body.venuePlaceId ? String(body.venuePlaceId).trim() : null;
    const venueLat = body.venueLat === '' || body.venueLat == null ? null : Number(body.venueLat);
    const venueLng = body.venueLng === '' || body.venueLng == null ? null : Number(body.venueLng);
    const isManualAddress = Boolean(body.isManualAddress);
    const durationHours = Number(body.durationHours || 1);
    const message = body.message ? String(body.message).slice(0, 2000) : null;
    const unlockCode = String(body.negotiationCode || body.unlockCode || '').trim().toUpperCase() || null;

    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(eventDate) && !Number.isNaN(Date.parse(`${eventDate}T00:00:00`)) && new Date(`${eventDate}T00:00:00`).toISOString().slice(0, 10) === eventDate;
    if (fullName.length < 2 || fullName.length > 120 || !/^\S+@\S+\.\S+$/.test(email) || email.length > 254 || !validDate || !venueName || venueName.length > 200 || !venueAddress || venueAddress.length > 500 || !Number.isFinite(durationHours) || durationHours < 1 || durationHours > 24 || !phone || phone.length > 40) {
      return NextResponse.json({ error: 'Enter a valid name, email, event date, duration, venue, and contact details.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();

    const { data: blocked } = await supabase
      .from('blocked_dates')
      .select('id, reason')
      .eq('blocked_date', eventDate)
      .maybeSingle();
    if (blocked) return NextResponse.json({ error: `This date is unavailable${blocked.reason ? `: ${blocked.reason}` : '.'}` }, { status: 409 });

    const { data: existingConfirmed } = await supabase
      .from('bookings')
      .select('id')
      .or(`event_date.eq.${eventDate},event_date.eq.${eventDate}`)
      .in('payment_status', ['CONFIRMED'])
      .limit(1);
    if (existingConfirmed && existingConfirmed.length) {
      return NextResponse.json({ error: 'This date already has a confirmed booking.' }, { status: 409 });
    }

    let standardAmount = 0;
    let finalAmount = 0;
    let verifiedCode: string | null = null;

    const [{ data: settingsRows, error: settingsError }, { data: stateRow, error: stateError }] = await Promise.all([
      supabase.from('settings').select('key, value'),
      supabase.from('state_prices').select('*').ilike('state_name', state || 'Lagos').maybeSingle(),
    ]);
    if (settingsError) console.error('Booking settings lookup warning:', settingsError.message);
    if (stateError) console.error('Booking state price lookup warning:', stateError.message);
    const settingsMap = Object.fromEntries((settingsRows || []).map((row: any) => [row.key, row.value]));
    const priceKey = eventType.includes('wedding') ? 'wedding' : eventType.includes('club') ? 'club' : eventType.includes('birthday') || eventType.includes('private') ? 'birthday' : eventType.includes('corporate') || eventType.includes('concert') || eventType.includes('festival') ? 'corporate' : 'corporate';
    const packagePrice = SITE_CONFIG.packages.find((pkg) => pkg.id === priceKey)?.startingPrice ?? 150000;
    let basePrice = Number(settingsMap[`price_${priceKey}`] || packagePrice);
    if (stateRow) basePrice = Number(stateRow.price);
    else if ((state || 'lagos').toLowerCase() !== 'lagos') basePrice += Number(settingsMap.travel_fee || 30000);
    standardAmount = basePrice;
    finalAmount = basePrice;

    if (unlockCode) {
      const { data: codeRow, error: codeError } = await supabase
        .from('custom_rate_codes').select('*').eq('code', unlockCode).maybeSingle();
      if (codeError) throw codeError;
      if (!codeRow) return NextResponse.json({ error: 'Unlock code not found.' }, { status: 404 });
      if (codeRow.is_used) return NextResponse.json({ error: 'Unlock code has already been used.' }, { status: 409 });
      if (new Date(codeRow.expires_at).getTime() <= Date.now()) {
        return NextResponse.json({ error: 'Unlock code has expired.' }, { status: 410 });
      }
      finalAmount = Number(codeRow.custom_amount);
      verifiedCode = unlockCode;
    }

    const reference = `SB-BK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const serverSupabase = await createServerSupabaseClient();
    const { data: authData } = await serverSupabase.auth.getUser().catch(() => ({ data: { user: null } }));

    const productionRow = {
      booking_ref: reference,
      client_name: fullName,
      client_email: email,
      client_phone: phone,
      event_type: eventType,
      event_date: eventDate,
      event_time: eventTime || null,
      duration_hours: Number.isFinite(durationHours) ? durationHours : 1,
      venue_name: venueName,
      venue_address: venueAddress,
      venue_place_id: venuePlaceId,
      venue_lat: Number.isFinite(venueLat as number) ? venueLat : null,
      venue_lng: Number.isFinite(venueLng as number) ? venueLng : null,
      is_manual_address: isManualAddress,
      standard_amount: standardAmount,
      final_amount: finalAmount,
      applied_unlock_code: verifiedCode,
      payment_status: 'PENDING',
      booking_status: 'AWAITING_PAYMENT',
    };

    const { data: created, error } = await supabase
      .from('bookings')
      .insert([productionRow])
      .select('*')
      .single();

    if (error) {
      const legacyRow = {
        reference,
        full_name: fullName,
        email,
        phone,
        event_date: eventDate,
        event_time: eventTime || null,
        event_type: eventType,
        state,
        location: location || venueAddress,
        venue: venueName,
        message,
        total_price: finalAmount,
        is_negotiated: Boolean(verifiedCode),
        agreed_price: verifiedCode ? finalAmount : null,
        negotiation_code: verifiedCode,
        status: 'PENDING',
        user_id: authData?.user?.id || null,
      };
      const fallback = await supabase.from('bookings').insert([legacyRow]).select('*').single();
      if (fallback.error) throw new Error(fallback.error.message);
      if (verifiedCode) await supabase.rpc('mark_rate_code_used', { p_code: verifiedCode, p_booking_id: fallback.data.id });
      return NextResponse.json(mapBooking(fallback.data), { status: 201 });
    }

    if (verifiedCode) {
      await supabase.rpc('mark_rate_code_used', { p_code: verifiedCode, p_booking_id: created.id });
    }
    return NextResponse.json(mapBooking(created), { status: 201 });
  } catch (error: any) {
    console.error('Failed to save booking:', error);
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: 'Booking details must be valid JSON.' }, { status: 400 });
    }
    return NextResponse.json({ error: 'We could not save your booking right now. Please try again or contact us on WhatsApp.' }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, status } = await request.json();
    const normalized = String(status || '').toUpperCase();
    if (!id || !['PENDING', 'CONFIRMED', 'REJECTED', 'COMPLETED'].includes(normalized)) {
      return NextResponse.json({ error: 'Valid booking ID and status are required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('bookings')
      .update({ status: normalized, updated_at: new Date().toISOString() })
      .eq('id', String(id))
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json(mapBooking(data));
  } catch (error: any) {
    console.error('Update booking error:', error);
    return NextResponse.json({ error: 'Failed to update booking.' }, { status: 500 });
  }
}
