import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  const bytes = crypto.randomBytes(8);
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('').slice(0, 8);
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const amount = Number(body.customAmount ?? body.price);
    const expiry = body.expiry || '24h';
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'Enter a valid custom amount.' }, { status: 400 });
    }

    const durations: Record<string, number> = {
      '24h': 24 * 60 * 60 * 1000,
      '48h': 48 * 60 * 60 * 1000,
      '7d': 7 * 24 * 60 * 60 * 1000,
    };
    const expiresAt = new Date(Date.now() + (durations[expiry] || durations['24h'])).toISOString();

    const supabase = getSupabaseAdminClient();
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = makeCode();
      const { data, error } = await supabase
        .from('custom_rate_codes')
        .insert([{
          code,
          custom_amount: amount,
          client_name: body.clientName ? String(body.clientName).trim() : null,
          client_phone: body.clientPhone ? String(body.clientPhone).trim() : null,
          notes: body.notes ? String(body.notes).trim() : null,
          is_used: false,
          expires_at: expiresAt,
        }])
        .select('*')
        .single();
      if (!error) {
        return NextResponse.json({
          id: data.id,
          code: data.code,
          customAmount: Number(data.custom_amount),
          expiresAt: data.expires_at,
          clientName: data.client_name,
          clientPhone: data.client_phone,
          isUsed: false,
        }, { status: 201 });
      }
      if (!String(error.message || '').toLowerCase().includes('duplicate')) throw error;
    }
    return NextResponse.json({ error: 'Could not generate a unique code. Try again.' }, { status: 500 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Unable to generate unlock code.' }, { status: 500 });
  }
}

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('custom_rate_codes')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data || []);
}

export async function DELETE(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  const id = String(body.id || '').trim();
  if (!id) return NextResponse.json({ error: 'Code ID is required.' }, { status: 400 });
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('custom_rate_codes')
    .update({ expires_at: new Date(0).toISOString() })
    .eq('id', id)
    .eq('is_used', false)
    .select('*')
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: 'Code is already used or could not be revoked.' }, { status: 409 });
  return NextResponse.json({ success: true });
}
