import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient } from '@/lib/supabase/admin';

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase.from('media_assets').delete().eq('id', id);
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Failed to delete item.' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { id } = await params;
    const body = await request.json();
    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (typeof body.isVisible === 'boolean') updates.is_active = body.isVisible;
    if (typeof body.order === 'number') updates.sort_order = body.order;

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('media_assets')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json({
      id: data.id,
      url: data.media_url,
      platform: data.subtitle,
      isVisible: data.is_active,
      order: data.sort_order,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to update item.' }, { status: 500 });
  }
}
