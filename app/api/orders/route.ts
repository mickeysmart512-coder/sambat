import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const params = new URL(request.url).searchParams;
    const status = params.get('status');
    const tourId = params.get('tourId');

    const supabase = getSupabaseAdminClient();
    let query = supabase
      .from('orders')
      .select('*, tour:tours(*), items:order_items(*), tickets(*)')
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status);
    if (tourId) query = query.eq('tour_id', tourId);

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json(data || []);
  } catch (error: any) {
    console.error('Fetch orders error:', error);
    return NextResponse.json({ error: 'Failed to load orders.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id, status } = await request.json();
    if (!id || !['PAID', 'FULFILLED', 'FAILED', 'CANCELLED'].includes(status)) {
      return NextResponse.json({ error: 'Invalid order update payload.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();

    if (status === 'CANCELLED' || status === 'FAILED') {
      await supabase.rpc('release_order_inventory', { p_order_id: id });
      await supabase.from('tickets').update({ status: 'CANCELLED' }).eq('order_id', id);
    }

    const { data, error } = await supabase
      .from('orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Update order error:', error);
    return NextResponse.json({ error: 'Failed to update order.' }, { status: 500 });
  }
}
