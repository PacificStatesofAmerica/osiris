/**
 * OSIRIS <-> Geoplanetical Studio integration types, layer registry,
 * and World Mode switching logic (Live Earth / Geoplanetical 2026 / Hybrid).
 */

export type GeoplaneticalWorldMode = 'live' | 'geoplanetical' | 'hybrid';

export type GeoplaneticalLayerId =
  | 'bases'
  | 'formations'
  | 'wars'
  | 'spaceports'
  | 'deposits'
  | 'cables'
  | 'countries';

export type GeoplaneticalLayerKey = `gp_${GeoplaneticalLayerId}`;

export interface GeoplaneticalLayerSpec {
  id: GeoplaneticalLayerId;
  key: GeoplaneticalLayerKey;
  label: string;
  description: string;
  color: string;
  opacity: number;
  defaultOnInGeoMode: boolean;
}

export const GEOPLANETICAL_LAYERS: GeoplaneticalLayerSpec[] = [
  {
    id: 'bases',
    key: 'gp_bases',
    label: 'Military Bases',
    description: 'Domestic & overseas garrisons',
    color: '#F59E0B',
    opacity: 0.9,
    defaultOnInGeoMode: true,
  },
  {
    id: 'formations',
    key: 'gp_formations',
    label: 'Active Formations',
    description: 'Fleets, air wings, divisions & SOF',
    color: '#38BDF8',
    opacity: 0.88,
    defaultOnInGeoMode: true,
  },
  {
    id: 'wars',
    key: 'gp_wars',
    label: 'Active Wars & Crises',
    description: 'Theater conflicts & escalations',
    color: '#EF4444',
    opacity: 0.95,
    defaultOnInGeoMode: true,
  },
  {
    id: 'spaceports',
    key: 'gp_spaceports',
    label: 'Spaceports',
    description: 'Orbital launch complexes',
    color: '#A855F7',
    opacity: 0.92,
    defaultOnInGeoMode: true,
  },
  {
    id: 'deposits',
    key: 'gp_deposits',
    label: 'Strategic Deposits',
    description: 'Critical minerals & energy reserves',
    color: '#10B981',
    opacity: 0.72,
    defaultOnInGeoMode: false,
  },
  {
    id: 'cables',
    key: 'gp_cables',
    label: 'Telecom Cables',
    description: 'Geoplanetical subsea cable network',
    color: '#06B6D4',
    opacity: 0.6,
    defaultOnInGeoMode: false,
  },
  {
    id: 'countries',
    key: 'gp_countries',
    label: 'Nation Dossiers',
    description: '212 polities · GDP, leaders & regimes',
    color: '#D4AF37',
    opacity: 0.85,
    defaultOnInGeoMode: true,
  },
];

export const GEOPLANETICAL_LAYER_KEYS: GeoplaneticalLayerKey[] = GEOPLANETICAL_LAYERS.map(l => l.key);

/** Real-world live OSINT layers paused while viewing pure Geoplanetical World Mode. */
const LIVE_EARTH_LAYER_KEYS = [
  'flights', 'private', 'jets', 'military',
  'maritime', 'sdk_sea', 'transit',
  'satellites', 'sat_comms', 'sat_military', 'sat_navigation', 'sat_earth', 'sat_science',
  'cctv', 'cctv_previews', 'live_news',
  'earthquakes', 'fires', 'weather',
  'infrastructure', 'global_incidents', 'alert_pins', 'gdelt_events',
  'malware', 'cyber_attacks', 'cf_outages', 'cf_attacks',
  'live_clouds', 'wind', 'rain',
];

export interface GeoplaneticalBridgeMeta {
  data_source: string;
  active_save: string | null;
  in_game_date: string;
  preset: string;
  country_filter?: string | null;
  counts: Record<string, number>;
  timestamp: string;
}

export interface GeoplaneticalResponse {
  connected: boolean;
  studioPublicUrl: string;
  error?: string;
  meta?: GeoplaneticalBridgeMeta;
  layers?: Record<string, { type: 'FeatureCollection'; features: Array<{ id?: string; geometry: any; properties: Record<string, any> }> }>;
}

export interface GeoplaneticalCountryDossier {
  ok: boolean;
  data_source: string;
  in_game_date: string;
  country: {
    country_key: string;
    name: string;
    iso2: string;
    lat: number | null;
    lon: number | null;
    gdp_bn: number | null;
    growth_pct: number | null;
    pop_m: number | null;
    mil_pct: number | null;
    leader: string;
    regime: string;
    blocs: string[];
  };
  summary: {
    bases_count: number;
    foreign_garrisons: number;
    formations_count: number;
    formations_by_domain: Record<string, number>;
    wars_count: number;
    spaceports_count: number;
    deposits_count: number;
    top_resources: Array<[string, number]>;
  };
  bases: Array<{ id: string; name: string; base_type: string; host_name: string; foreign_garrison: boolean; lat: number; lon: number }>;
  formations: Array<{ id: string; name: string; formation_type: string; domain: string; base_name: string; lat: number; lon: number }>;
  wars: Array<{ id: string; name: string; kind: string; belligerents: string }>;
  spaceports: Array<{ id: string; name: string; lat: number; lon: number }>;
}

export function parseWorldMode(raw: string | null | undefined): GeoplaneticalWorldMode | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();
  if (v === 'live' || v === 'earth') return 'live';
  if (v === 'geoplanetical' || v === 'geo' || v === 'save') return 'geoplanetical';
  if (v === 'hybrid' || v === 'overlay') return 'hybrid';
  return null;
}

/**
 * Compute updated `activeLayers` when transitioning between
 * Live Earth, Geoplanetical 2026 World, and Hybrid Overlay modes.
 * Preserves the user's Live Earth layer preferences across switches.
 */
export function transitionWorldModeLayers(
  current: Record<string, boolean>,
  fromMode: GeoplaneticalWorldMode,
  toMode: GeoplaneticalWorldMode,
  savedLiveLayers: Record<string, boolean> | null,
): { nextLayers: Record<string, boolean>; nextSavedLive: Record<string, boolean> | null } {
  if (fromMode === toMode) {
    return { nextLayers: current, nextSavedLive: savedLiveLayers };
  }

  // Snapshot Live Earth toggles before turning them off for pure Geoplanetical mode
  let snapshot = savedLiveLayers;
  if (fromMode !== 'geoplanetical' && toMode === 'geoplanetical') {
    snapshot = {};
    for (const k of LIVE_EARTH_LAYER_KEYS) {
      snapshot[k] = Boolean(current[k]);
    }
  }

  const next: Record<string, boolean> = { ...current };

  if (toMode === 'live') {
    // Restore Live Earth layers if we hid them, and turn off Geoplanetical layers
    if (fromMode === 'geoplanetical' && snapshot) {
      for (const k of LIVE_EARTH_LAYER_KEYS) next[k] = Boolean(snapshot[k]);
    }
    for (const spec of GEOPLANETICAL_LAYERS) next[spec.key] = false;
  } else if (toMode === 'geoplanetical') {
    // Hide real-world OSINT clutter and enable default Geoplanetical 2026 layers
    for (const k of LIVE_EARTH_LAYER_KEYS) next[k] = false;
    const anyGpAlreadyOn = GEOPLANETICAL_LAYERS.some(spec => Boolean(current[spec.key]));
    if (!anyGpAlreadyOn) {
      for (const spec of GEOPLANETICAL_LAYERS) next[spec.key] = spec.defaultOnInGeoMode;
    }
  } else {
    // Hybrid Overlay: restore Live Earth layers if coming from pure Geoplanetical AND ensure Geoplanetical layers are on
    if (fromMode === 'geoplanetical' && snapshot) {
      for (const k of LIVE_EARTH_LAYER_KEYS) next[k] = Boolean(snapshot[k]);
    }
    const anyGpAlreadyOn = GEOPLANETICAL_LAYERS.some(spec => Boolean(current[spec.key]));
    if (!anyGpAlreadyOn) {
      for (const spec of GEOPLANETICAL_LAYERS) next[spec.key] = spec.defaultOnInGeoMode;
    }
  }

  return { nextLayers: next, nextSavedLive: snapshot };
}
