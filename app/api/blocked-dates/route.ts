import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase.from('blocked_dates').select('blocked_date, reason').order('blocked_date', { ascending: true });
    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to load unavailable dates.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const date = String(body.blockedDate || body.blocked_date || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'Valid date is required.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from('blocked_dates').upsert([{ blocked_date: date, reason: String(body.reason || 'Unavailable').trim() }], { onConflict: 'blocked_date' }).select('*').single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Blocked-date ID is required.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from('blocked_dates').delete().eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
