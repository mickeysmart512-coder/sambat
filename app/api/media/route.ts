import { NextRequest, NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';

const BUCKET = 'sambat-media';

function extractStoragePath(mediaUrl?: string | null, explicitPath?: string | null): string | null {
  if (explicitPath) return explicitPath;
  if (!mediaUrl) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = mediaUrl.indexOf(marker);
  if (idx !== -1) {
    return decodeURIComponent(mediaUrl.slice(idx + marker.length).split('?')[0]);
  }
  return null;
}

export async function GET(request: NextRequest) {
  try {
    const page = request.nextUrl.searchParams.get('page');
    const section = request.nextUrl.searchParams.get('section');
    const adminRequested = request.nextUrl.searchParams.get('admin') === '1';

    let useAdmin = false;
    if (adminRequested) {
      useAdmin = await isAdmin();
      if (!useAdmin) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const supabase = useAdmin ? getSupabaseAdminClient() : getSupabasePublicClient();
    let query = supabase
      .from('media_assets')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (!useAdmin) query = query.eq('is_active', true);
    if (page) query = query.eq('page', page);
    if (section) query = query.eq('section', section);

    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json(data || []);
  } catch (error: any) {
    console.error('Fetch media assets error:', error);
    // Public media is optional content. Keep public pages usable while storage
    // credentials or the media table are being configured.
    if (request.nextUrl.searchParams.get('admin') !== '1') {
      return NextResponse.json([]);
    }
    return NextResponse.json({ error: 'Unable to load media assets.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
    }

    const mediaType = ['image', 'video', 'audio', 'youtube'].includes(body.mediaType)
      ? body.mediaType
      : 'image';
    const orientation = body.orientation === 'portrait' ? 'portrait' : 'landscape';

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('media_assets')
      .insert([
        {
          page: String(body.page || 'home'),
          section: String(body.section || 'gallery'),
          title,
          subtitle: body.subtitle || null,
          caption: body.caption || null,
          media_url: body.mediaUrl || null,
          storage_path: body.storagePath || extractStoragePath(body.mediaUrl),
          poster_url: body.posterUrl || null,
          media_type: mediaType,
          orientation,
          link_url: body.linkUrl || null,
          alt_text: body.altText || title,
          is_active: body.isActive !== false && body.visible !== false,
          sort_order: Number.isFinite(Number(body.sortOrder)) ? Number(body.sortOrder) : 0,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (error: any) {
    console.error('Create media asset error:', error);
    return NextResponse.json({ error: error?.message || 'Unable to create media item.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Media item ID is required.' }, { status: 400 });
    }

    const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (body.page !== undefined) updates.page = body.page;
    if (body.section !== undefined) updates.section = body.section;
    if (body.title !== undefined) updates.title = String(body.title).trim();
    if (body.subtitle !== undefined) updates.subtitle = body.subtitle;
    if (body.caption !== undefined) updates.caption = body.caption;
    if (body.mediaUrl !== undefined) {
      updates.media_url = body.mediaUrl;
      updates.storage_path = body.storagePath || extractStoragePath(body.mediaUrl);
    }
    if (body.posterUrl !== undefined) updates.poster_url = body.posterUrl;
    if (body.mediaType !== undefined) updates.media_type = body.mediaType;
    if (body.orientation !== undefined) updates.orientation = body.orientation;
    if (body.linkUrl !== undefined) updates.link_url = body.linkUrl;
    if (body.altText !== undefined) updates.alt_text = body.altText;
    if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive);
    else if (body.visible !== undefined) updates.is_active = Boolean(body.visible);
    if (body.sortOrder !== undefined) updates.sort_order = Number(body.sortOrder);

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('media_assets')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Update media asset error:', error);
    return NextResponse.json({ error: 'Unable to update media item.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Media item ID is required.' }, { status: 400 });
    }

    const supabase = getSupabaseAdminClient();
    const { data: existing } = await supabase
      .from('media_assets')
      .select('id, storage_path, media_url, poster_url')
      .eq('id', id)
      .maybeSingle();

    const { error } = await supabase.from('media_assets').delete().eq('id', id);
    if (error) throw error;

    // Remove associated storage file(s) from Supabase Storage
    const pathsToDelete = [
      extractStoragePath(existing?.media_url, existing?.storage_path),
      extractStoragePath(existing?.poster_url, null),
    ].filter((p): p is string => Boolean(p));

    if (pathsToDelete.length > 0) {
      const { error: storageError } = await supabase.storage.from(BUCKET).remove(pathsToDelete);
      if (storageError) {
        console.error('Storage file cleanup warning:', storageError.message);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete media asset error:', error);
    return NextResponse.json({ error: 'Unable to delete media item.' }, { status: 500 });
  }
}
