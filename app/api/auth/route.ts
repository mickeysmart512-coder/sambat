import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'Legacy mock authentication has been removed. Use Supabase Auth (/auth).' },
    { status: 410 }
  );
}
