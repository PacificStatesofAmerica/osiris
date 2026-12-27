import { describe, expect, it, vi, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import {
  GEOPLANETICAL_LAYERS,
  parseWorldMode,
  transitionWorldModeLayers,
} from './geoplanetical';

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.GEOPLANETICAL_STUDIO_URL;
  delete process.env.OSIRIS_BRIDGE_KEY;
});

describe('Geoplanetical World Mode transitions', () => {
  it('parses URL worldMode aliases safely', () => {
    expect(parseWorldMode('live')).toBe('live');
    expect(parseWorldMode('geoplanetical')).toBe('geoplanetical');
    expect(parseWorldMode('GEO')).toBe('geoplanetical');
    expect(parseWorldMode('hybrid')).toBe('hybrid');
    expect(parseWorldMode('unknown')).toBeNull();
    expect(parseWorldMode(null)).toBeNull();
  });

  it('snapshots live layers when entering geoplanetical mode and restores them on return', () => {
    const start: Record<string, boolean> = {
      flights: true,
      satellites: true,
      cctv: true,
      earthquakes: false,
      gp_bases: false,
      gp_formations: false,
      gp_wars: false,
      gp_spaceports: false,
      gp_deposits: false,
      gp_cables: false,
      gp_countries: false,
    };

    const toGeo = transitionWorldModeLayers(start, 'live', 'geoplanetical', null);
    expect(toGeo.nextLayers.flights).toBe(false);
    expect(toGeo.nextLayers.satellites).toBe(false);
    expect(toGeo.nextLayers.cctv).toBe(false);
    expect(toGeo.nextLayers.gp_bases).toBe(true);
    expect(toGeo.nextLayers.gp_formations).toBe(true);
    expect(toGeo.nextLayers.gp_countries).toBe(true);
    expect(toGeo.nextLayers.gp_deposits).toBe(false);

    // Switching from geoplanetical to hybrid restores live layers while keeping Geoplanetical active
    const toHybrid = transitionWorldModeLayers(toGeo.nextLayers, 'geoplanetical', 'hybrid', toGeo.nextSavedLive);
    expect(toHybrid.nextLayers.flights).toBe(true);
    expect(toHybrid.nextLayers.satellites).toBe(true);
    expect(toHybrid.nextLayers.cctv).toBe(true);
    expect(toHybrid.nextLayers.earthquakes).toBe(false);
    expect(toHybrid.nextLayers.gp_bases).toBe(true);

    // Returning to live turns off Geoplanetical layers
    const backLive = transitionWorldModeLayers(toHybrid.nextLayers, 'hybrid', 'live', toHybrid.nextSavedLive);
    expect(backLive.nextLayers.flights).toBe(true);
    for (const spec of GEOPLANETICAL_LAYERS) {
      expect(backLive.nextLayers[spec.key]).toBe(false);
    }
  });
});

describe('GET /api/geoplanetical proxy route', () => {
  it('forwards X-Osiris-Bridge-Key and returns connected layers', async () => {
    process.env.GEOPLANETICAL_STUDIO_URL = 'http://geo-studio.test:8095';
    process.env.OSIRIS_BRIDGE_KEY = 'secret-123';
    const fetchMock = vi.fn(async () =>
      Response.json({
        ok: true,
        meta: { data_source: 'baseline_2026', in_game_date: '2026-01-01', counts: { countries: 212 } },
        layers: { countries: { type: 'FeatureCollection', features: [] } },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    vi.resetModules();
    const { GET } = await import('@/app/api/geoplanetical/route');
    const res = await GET(new NextRequest('http://localhost:3000/api/geoplanetical?fresh=1'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.connected).toBe(true);
    expect(body.meta.counts.countries).toBe(212);
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['X-Osiris-Bridge-Key']).toBe('secret-123');
  });

  it('degrades gracefully when Geoplanetical Studio is offline', async () => {
    process.env.GEOPLANETICAL_STUDIO_URL = 'http://geo-studio.test:8095';
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('ECONNREFUSED'); }));

    vi.resetModules();
    const { GET } = await import('@/app/api/geoplanetical/route');
    const res = await GET(new NextRequest('http://localhost:3000/api/geoplanetical?fresh=1'));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.connected).toBe(false);
    expect(body.error).toContain('ECONNREFUSED');
  });
});
