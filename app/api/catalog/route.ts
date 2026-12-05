import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase
      .from('media_assets')
      .select('*')
      .eq('section', 'social')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) throw error;
    return NextResponse.json(
      (data || []).map((row: any) => ({
        id: row.id,
        url: row.media_url,
        platform: row.subtitle || 'instagram',
        isVisible: row.is_active,
        order: row.sort_order,
        createdAt: row.created_at,
      }))
    );
  } catch {
    return NextResponse.json([], { status: 200 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const body = await request.json();
    const url = String(body.url || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      return NextResponse.json({ error: 'A valid URL is required.' }, { status: 400 });
    }
    const platform = body.platform || (url.includes('tiktok') ? 'tiktok' : 'instagram');

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('media_assets')
      .insert([
        {
          page: 'experiences',
          section: 'social',
          title: `${platform.toUpperCase()} Highlight`,
          subtitle: platform,
          media_url: url,
          media_type: 'image',
          orientation: 'portrait',
          is_active: true,
          sort_order: 0,
        },
      ])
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
    return NextResponse.json({ error: 'Failed to create catalog item.' }, { status: 500 });
  }
}
