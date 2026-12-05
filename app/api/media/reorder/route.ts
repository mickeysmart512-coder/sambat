import { NextRequest, NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function PATCH(request: NextRequest) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body.id || '').trim();
    const direction = body.direction === 'down' ? 'down' : 'up';
    if (!id) return NextResponse.json({ error: 'Item ID is required.' }, { status: 400 });

    const supabase = getSupabaseAdminClient();
    const { data: item, error: itemError } = await supabase
      .from('media_assets')
      .select('id, page, section, sort_order')
      .eq('id', id)
      .single();

    if (itemError || !item) {
      return NextResponse.json({ error: 'Item not found.' }, { status: 404 });
    }

    const { data: siblings, error: siblingsError } = await supabase
      .from('media_assets')
      .select('id, sort_order')
      .eq('page', item.page)
      .eq('section', item.section)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (siblingsError || !siblings) throw siblingsError || new Error('Failed to load siblings');

    const index = siblings.findIndex((row) => row.id === id);
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (index === -1 || targetIndex < 0 || targetIndex >= siblings.length) {
      return NextResponse.json({ success: true });
    }

    const target = siblings[targetIndex];
    const currentOrder = item.sort_order === target.sort_order ? index : item.sort_order;
    const targetOrder = item.sort_order === target.sort_order ? targetIndex : target.sort_order;

    await supabase.from('media_assets').update({ sort_order: targetOrder }).eq('id', item.id);
    await supabase.from('media_assets').update({ sort_order: currentOrder }).eq('id', target.id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Reorder media error:', error);
    return NextResponse.json({ error: 'Unable to reorder media item.' }, { status: 500 });
  }
}
