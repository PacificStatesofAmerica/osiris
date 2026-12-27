import { NextResponse } from 'next/server';
import { getClientIp, isPublicIp, isRateLimited } from '@/lib/ssrf-guard';

export async function GET(req: Request) {
  const clientIp = getClientIp(req);
  if (isRateLimited(`shodan:${clientIp}`, 20, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const ip = searchParams.get('ip')?.trim();

  if (!ip) {
    return NextResponse.json({ error: 'Missing IP parameter' }, { status: 400 });
  }
  if (!isPublicIp(ip)) {
    return NextResponse.json({ error: 'Invalid or non-public IP address' }, { status: 400 });
  }

  try {
    const res = await fetch(`https://internetdb.shodan.io/${encodeURIComponent(ip)}`, {
      signal: AbortSignal.timeout(8000),
      cache: 'no-store'
    });

    if (res.status === 404) {
      return NextResponse.json({
        ip,
        status: 'No Shodan InternetDB records found',
        ports: [],
        cpes: [],
        hostnames: [],
        tags: [],
        vulns: []
      });
    }

    if (!res.ok) {
      throw new Error(`Shodan HTTP ${res.status}`);
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error: any) {
    return NextResponse.json({ error: 'Shodan lookup failed', detail: error.message }, { status: 502 });
  }
}
