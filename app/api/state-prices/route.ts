import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase
      .from('state_prices')
      .select('*')
      .order('state_name', { ascending: true });

    if (error) throw error;
    return NextResponse.json(
      (data || []).map((row: any) => ({
        id: row.id,
        stateName: row.state_name,
        price: Number(row.price),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }))
    );
  } catch (error: any) {
    console.error('Fetch state prices error:', error);
    return NextResponse.json({ error: 'Failed to fetch state prices.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const stateName = String(body.stateName || '').trim();
    const price = Number(body.price);
    if (!stateName || !Number.isFinite(price) || price < 0) {
      return NextResponse.json({ error: 'Valid state name and price are required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('state_prices')
      .upsert(
        { state_name: stateName, price, updated_at: new Date().toISOString() },
        { onConflict: 'state_name' }
      )
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({
      id: data.id,
      stateName: data.state_name,
      price: Number(data.price),
    });
  } catch (error: any) {
    console.error('Save state price error:', error);
    return NextResponse.json({ error: 'Failed to save state price.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await request.json();
    if (!id) return NextResponse.json({ error: 'ID is required.' }, { status: 400 });

    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from('state_prices').delete().eq('id', String(id));
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete state price error:', error);
    return NextResponse.json({ error: 'Failed to delete state price.' }, { status: 500 });
  }
}
