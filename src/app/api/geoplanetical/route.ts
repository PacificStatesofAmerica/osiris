import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const maxDuration = 20;

const DEFAULT_STUDIO_URL = 'http://geoplanetical-studio:8095';
const DEFAULT_PUBLIC_URL = 'http://localhost:8095';
const CACHE_TTL_MS = 15_000;

interface CacheSlot {
  expiresAt: number;
  body: unknown;
}
const cache = new Map<string, CacheSlot>();

function studioInternalUrl(): string {
  return (process.env.GEOPLANETICAL_STUDIO_URL || DEFAULT_STUDIO_URL).trim().replace(/\/$/, '');
}

function studioPublicUrl(): string {
  return (process.env.GEOPLANETICAL_PUBLIC_URL || DEFAULT_PUBLIC_URL).trim().replace(/\/$/, '');
}

function bridgeHeaders(): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const key = process.env.OSIRIS_BRIDGE_KEY?.trim();
  if (key) headers['X-Osiris-Bridge-Key'] = key;
  return headers;
}

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const mode = searchParams.get('mode') || 'layers';
  const layers = searchParams.get('layers') || 'bases,formations,wars,spaceports,deposits,cables,countries';
  const country = searchParams.get('country')?.trim() || '';
  const fresh = searchParams.get('fresh') === '1';

  const cacheKey = `${mode}:${layers}:${country}`;
  const now = Date.now();
  if (!fresh) {
    const hit = cache.get(cacheKey);
    if (hit && now < hit.expiresAt) {
      return NextResponse.json(hit.body, {
        headers: { 'Cache-Control': 'private, max-age=10' },
      });
    }
  }

  const base = studioInternalUrl();
  const target =
    mode === 'status'
      ? `${base}/api/osiris-bridge/status`
      : `${base}/api/osiris-bridge/layers?layers=${encodeURIComponent(layers)}${country ? `&country=${encodeURIComponent(country)}` : ''}`;

  try {
    const res = await fetch(target, {
      headers: bridgeHeaders(),
      signal: AbortSignal.timeout(12_000),
      cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) {
      return NextResponse.json({
        connected: false,
        studioPublicUrl: studioPublicUrl(),
        error: 'Geoplanetical Studio rejected the bridge key (set matching OSIRIS_BRIDGE_KEY in both services).',
      });
    }

    if (!res.ok) {
      return NextResponse.json({
        connected: false,
        studioPublicUrl: studioPublicUrl(),
        error: `Geoplanetical Studio returned HTTP ${res.status}`,
      });
    }

    const upstream = await res.json();
    const payload = {
      connected: true,
      studioPublicUrl: studioPublicUrl(),
      ...upstream,
    };

    if (cache.size > 32) {
      const oldest = cache.keys().next().value;
      if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, body: payload });

    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'private, max-age=10' },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'unreachable';
    return NextResponse.json({
      connected: false,
      studioPublicUrl: studioPublicUrl(),
      error: `Geoplanetical Studio unreachable at ${base} (${msg})`,
    });
  }
}

export async function POST() {
  const base = studioInternalUrl();
  try {
    const res = await fetch(`${base}/api/osiris-bridge/sync-sdk`, {
      method: 'POST',
      headers: bridgeHeaders(),
      signal: AbortSignal.timeout(15_000),
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      return NextResponse.json(
        { connected: res.status !== 502, error: body.detail || `HTTP ${res.status}` },
        { status: res.status },
      );
    }
    cache.clear();
    return NextResponse.json({ connected: true, ...body });
  } catch (err: unknown) {
    return NextResponse.json(
      { connected: false, error: err instanceof Error ? err.message : 'Bridge unreachable' },
      { status: 502 },
    );
  }
}
