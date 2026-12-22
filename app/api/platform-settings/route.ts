import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

export async function GET() {
  const supabase = getSupabasePublicClient();
  const { data, error } = await supabase.from('platform_settings').select('*').eq('id', true).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || {});
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const updates: Record<string, unknown> = { id: true, updated_at: new Date().toISOString() };
  if (body.whatsappNumber !== undefined) updates.whatsapp_number = String(body.whatsappNumber).trim();
  if (body.adminNotificationEmail !== undefined) updates.admin_notification_email = String(body.adminNotificationEmail).trim();
  if (body.defaultBookingRate !== undefined) updates.default_booking_rate = Number(body.defaultBookingRate);
  if (body.bookingWhatsappTemplate !== undefined) updates.booking_whatsapp_template = String(body.bookingWhatsappTemplate);
  if (body.disputeWhatsappTemplate !== undefined) updates.dispute_whatsapp_template = String(body.disputeWhatsappTemplate);
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from('platform_settings').upsert([updates], { onConflict: 'id' }).select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
