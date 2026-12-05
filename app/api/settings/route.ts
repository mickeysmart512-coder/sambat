import { NextResponse } from 'next/server';
import { isAdmin } from '@/lib/admin';
import { getSupabaseAdminClient, getSupabasePublicClient } from '@/lib/supabase/admin';
import { SITE_CONFIG } from '@/src/config/site';

export async function GET() {
  try {
    const defaults: Record<string, string> = {
      price_wedding: String(SITE_CONFIG.packages.find((p) => p.id === 'wedding')!.startingPrice),
      price_club: String(SITE_CONFIG.packages.find((p) => p.id === 'club')!.startingPrice),
      price_birthday: String(SITE_CONFIG.packages.find((p) => p.id === 'birthday')!.startingPrice),
      price_corporate: String(SITE_CONFIG.packages.find((p) => p.id === 'corporate')!.startingPrice),
      travel_fee: '30000',
      default_ticket_regular_price: '10000',
      default_ticket_vip_price: '25000',
      base_location: 'Lagos',
    };

    const supabase = getSupabasePublicClient();
    const { data, error } = await supabase.from('settings').select('key, value');
    if (error) throw error;

    const map = Object.fromEntries((data || []).map((row: any) => [row.key, row.value]));
    return NextResponse.json({ ...defaults, ...map });
  } catch (error: any) {
    console.error('Fetch settings error:', error);
    return NextResponse.json({ error: 'Failed to fetch settings.' }, { status: 500 });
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
      const entries = Object.entries(body.updates).map(([key, value]) => ({
        key,
        value: String(value),
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from('settings').upsert(entries, { onConflict: 'key' });
      if (error) throw error;
      return NextResponse.json({ success: true });
    }

    if (!body.key || typeof body.value !== 'string') {
      return NextResponse.json({ error: 'Invalid setting key/value.' }, { status: 400 });
    }

    const { data, error } = await supabase
      .from('settings')
      .upsert(
        { key: String(body.key), value: body.value, updated_at: new Date().toISOString() },
        { onConflict: 'key' }
      )
      .select()
      .single();

    if (error) throw error;
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Update setting error:', error);
    return NextResponse.json({ error: 'Failed to update setting.' }, { status: 500 });
  }
}
