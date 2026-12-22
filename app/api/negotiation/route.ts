import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(6);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const price = Number(body.price);
    if (!Number.isFinite(price) || price <= 0) {
      return NextResponse.json({ error: 'Enter a valid agreed price above 0.' }, { status: 400 });
    }

    const expiresAt = body.expiresAt
      ? new Date(body.expiresAt).toISOString()
      : new Date(Date.now() + 15 * 60_000).toISOString();

    const code = generateCode();
    const supabase = getSupabaseAdminClient();

    const { data, error } = await supabase
      .from('negotiation_codes')
      .insert([{ code, price, expires_at: expiresAt, is_used: false }])
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json(
      {
        id: data.id,
        code: data.code,
        price: Number(data.price),
        expiresAt: data.expires_at,
        isUsed: data.is_used,
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Generate negotiation code error:', error);
    return NextResponse.json({ error: 'Failed to generate negotiation code.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const adminList = searchParams.get('admin') === '1';
    const supabase = getSupabaseAdminClient();

    if (adminList) {
      if (!(await isAdmin())) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const { data, error } = await supabase
        .from('negotiation_codes')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return NextResponse.json(data || []);
    }

    const code = searchParams.get('code')?.trim().toUpperCase();
    if (!code) {
      return NextResponse.json({ error: 'Code is required.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('negotiation_codes')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (error) throw error;
    if (!data) return NextResponse.json({ error: 'Invalid negotiation code.' }, { status: 404 });
    if (data.is_used) return NextResponse.json({ error: 'Code has already been used.' }, { status: 400 });
    if (new Date() > new Date(data.expires_at)) {
      return NextResponse.json({ error: 'Code has expired.' }, { status: 400 });
    }

    return NextResponse.json({
      id: data.id,
      code: data.code,
      price: Number(data.price),
      expiresAt: data.expires_at,
      isUsed: data.is_used,
    });
  } catch (error: any) {
    console.error('Validate negotiation code error:', error);
    return NextResponse.json({ error: 'Failed to validate code.' }, { status: 500 });
  }
}
