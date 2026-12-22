import { NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = String(body.code || '').trim().toUpperCase();
    if (!/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/.test(code)) {
      return NextResponse.json({ error: 'Enter a valid 8-character unlock code.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('custom_rate_codes')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Unlock code not found.' }, { status: 404 });
    if (data.is_used) return NextResponse.json({ error: 'This unlock code has already been used.' }, { status: 409 });
    if (new Date(data.expires_at).getTime() <= Date.now()) {
      return NextResponse.json({ error: 'This unlock code has expired.' }, { status: 410 });
    }

    return NextResponse.json({
      code: data.code,
      customAmount: Number(data.custom_amount),
      clientName: data.client_name,
      expiresAt: data.expires_at,
    });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to verify unlock code.' }, { status: 500 });
  }
}
