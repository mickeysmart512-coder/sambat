import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';
import { SITE_CONFIG } from '@/src/config/site';

const DEFAULT_SITE_CONTENT: Record<string, string> = {
  hero_eyebrow: 'LAGOS · NIGERIA · AVAILABLE NATIONWIDE',
  hero_title: 'DJ SAMBAT',
  hero_subtitle: 'LIVE MC & DJ',
  hero_copy: SITE_CONFIG.positioning,
  hero_marquee: 'WEDDING RECEPTIONS · CLUB PEAK HOURS · PRIVATE CELEBRATIONS · CORPORATE STAGES · ',
  about_heading: 'THE VOICE OF THE NIGHT',
  about_bio_1:
    'Live MC, crowd-control hypeman and set curator for weddings, clubs and corporate stages. He hosts entrances and reception moments, guides peak-hour transitions alongside a resident DJ, or delivers a full DJ and sound set when the event needs it.',
  about_bio_2:
    'Before the event, Sambat aligns the cue sheet and music handoffs with the planner and resident DJ. On the night, he keeps announcements clear and moves the room between key moments without interrupting the programme.',
  past_venues: 'The Good Beach · Eko Hotel · Quilox · Landmark · The Terrace',
  whatsapp_number: SITE_CONFIG.whatsappNumber,
  phone_display: SITE_CONFIG.phoneDisplay,
  booking_email: SITE_CONFIG.bookingEmail,
  instagram_url: SITE_CONFIG.socials.instagram.url,
  tiktok_url: SITE_CONFIG.socials.tiktok.url,
  youtube_url: SITE_CONFIG.socials.youtube.url,
};

export async function GET() {
  try {
    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase.from('site_content').select('key, value');
    if (error) throw error;

    const map = Object.fromEntries((data || []).map((row: any) => [row.key, row.value]));
    return NextResponse.json({ ...DEFAULT_SITE_CONTENT, ...map });
  } catch (error: any) {
    console.error('Fetch site content error:', error);
    return NextResponse.json(DEFAULT_SITE_CONTENT);
  }
}

export async function POST(request: Request) {
  try {
    if (!(await isAdmin())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const supabase = getSupabaseAdminClient();

    if (body.updates && typeof body.updates === 'object') {
      const rows = Object.entries(body.updates).map(([key, value]) => ({
        key: String(key).trim(),
        value: String(value ?? ''),
        content_type: 'text',
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from('site_content').upsert(rows, { onConflict: 'key' });
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    const key = String(body.key || '').trim();
    if (!key) {
      return NextResponse.json({ error: 'Content key is required.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('site_content')
      .upsert(
        {
          key,
          value: String(body.value ?? ''),
          content_type: String(body.contentType || 'text'),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      )
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Save site content error:', error);
    return NextResponse.json({ error: 'Failed to save site content.' }, { status: 500 });
  }
}
