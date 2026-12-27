import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 15;

const DEFAULT_STUDIO_URL = 'http://geoplanetical-studio:8095';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ ck: string }> },
) {
  const { ck } = await context.params;
  const cleanCk = ck?.trim();
  if (!cleanCk || cleanCk.length > 64) {
    return NextResponse.json({ error: 'Invalid country key' }, { status: 400 });
  }

  const base = (process.env.GEOPLANETICAL_STUDIO_URL || DEFAULT_STUDIO_URL).trim().replace(/\/$/, '');
  const headers: Record<string, string> = { Accept: 'application/json' };
  const key = process.env.OSIRIS_BRIDGE_KEY?.trim();
  if (key) headers['X-Osiris-Bridge-Key'] = key;

  try {
    const res = await fetch(`${base}/api/osiris-bridge/country/${encodeURIComponent(cleanCk)}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    return NextResponse.json(body, { status: res.status });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Geoplanetical Studio unreachable' },
      { status: 502 },
    );
  }
}
