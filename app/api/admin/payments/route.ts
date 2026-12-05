import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(request.url);
  const search = url.searchParams.get('search')?.trim().toLowerCase();
  const supabase = getSupabaseAdminClient();
  let query = supabase.from('payments').select('*').order('created_at', { ascending: false }).limit(500);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const filtered = (data || []).filter((payment: any) => {
    if (!search) return true;
    return [payment.reference, payment.customer_email, payment.customer_phone].some((value) => String(value || '').toLowerCase().includes(search));
  });
  return NextResponse.json(filtered);
}
