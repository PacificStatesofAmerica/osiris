'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Globe2,
  Layers,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Shield,
  Swords,
  X,
} from 'lucide-react';
import {
  GEOPLANETICAL_LAYERS,
  type GeoplaneticalCountryDossier,
  type GeoplaneticalResponse,
  type GeoplaneticalWorldMode,
} from '@/lib/geoplanetical';

interface GeoplaneticalPanelProps {
  worldMode: GeoplaneticalWorldMode;
  onChangeWorldMode: (mode: GeoplaneticalWorldMode) => void;
  bridge: GeoplaneticalResponse | null;
  loading: boolean;
  onRefresh: () => void;
  activeLayers: Record<string, boolean>;
  onToggleLayer: (key: string) => void;
  selectedCountryKey: string | null;
  onSelectCountryKey: (ck: string | null) => void;
  onFlyTo: (lat: number, lng: number, zoom?: number) => void;
  onClose?: () => void;
}

const SOURCE_LABELS: Record<string, string> = {
  live_session: 'LIVE SAVE',
  pdb: 'PDB 2026',
  baseline_2026: '2026 BASELINE',
};

export default function GeoplaneticalPanel({
  worldMode,
  onChangeWorldMode,
  bridge,
  loading,
  onRefresh,
  activeLayers,
  onToggleLayer,
  selectedCountryKey,
  onSelectCountryKey,
  onFlyTo,
  onClose,
}: GeoplaneticalPanelProps) {
  const [query, setQuery] = useState('');
  const [dossier, setDossier] = useState<GeoplaneticalCountryDossier | null>(null);
  const [dossierLoading, setDossierLoading] = useState(false);

  useEffect(() => {
    if (!selectedCountryKey || !bridge?.connected) {
      setDossier(null);
      return;
    }
    let cancelled = false;
    setDossierLoading(true);
    fetch(`/api/geoplanetical/country/${encodeURIComponent(selectedCountryKey)}`)
      .then(r => (r.ok ? r.json() : null))
      .then((d: GeoplaneticalCountryDossier | null) => {
        if (!cancelled) setDossier(d && d.ok ? d : null);
      })
      .catch(() => {
        if (!cancelled) setDossier(null);
      })
      .finally(() => {
        if (!cancelled) setDossierLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCountryKey, bridge?.connected]);

  const countryList = useMemo(() => {
    const feats = bridge?.layers?.countries?.features ?? [];
    const q = query.trim().toLowerCase();
    return feats
      .filter(f => {
        if (!q) return true;
        const name = String(f.properties?.name || '').toLowerCase();
        const iso2 = String(f.properties?.iso2 || '').toLowerCase();
        const leader = String(f.properties?.leader || '').toLowerCase();
        return name.includes(q) || iso2 === q || leader.includes(q);
      })
      .sort((a, b) => Number(b.properties?.gdp_bn || 0) - Number(a.properties?.gdp_bn || 0) || String(a.properties?.name || '').localeCompare(String(b.properties?.name || '')))
      .slice(0, 40);
  }, [bridge?.layers?.countries, query]);

  const counts = bridge?.meta?.counts ?? {};
  const studioUrl = bridge?.studioPublicUrl || 'http://localhost:8095';

  return (
    <div className="space-y-3 font-mono text-white">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe2 className="w-4 h-4 text-[var(--gold-primary)] shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold tracking-[0.18em] text-[var(--gold-primary)] truncate">
              GEOPLANETICAL STUDIO
            </div>
            <div className="flex items-center gap-1.5 text-[9px] text-white/60">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${bridge?.connected ? 'bg-[#00E676]' : 'bg-[#FF3D57]'}`}
              />
              <span>
                {bridge?.connected
                  ? `${SOURCE_LABELS[bridge.meta?.data_source || ''] || 'CONNECTED'} · ${bridge.meta?.in_game_date || '2026-01-01'}`
                  : 'BRIDGE OFFLINE'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="p-1 rounded hover:bg-white/10 text-white/60 hover:text-white transition-colors"
            title="Refresh Geoplanetical bridge layers"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <a
            href={selectedCountryKey ? `${studioUrl}/#country/${encodeURIComponent(selectedCountryKey)}` : `${studioUrl}/#situation-room`}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1 rounded hover:bg-white/10 text-[var(--gold-primary)]"
            title="Open Geoplanetical Studio"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded hover:bg-white/10 text-white/50 hover:text-white"
              title="Close panel"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* World Mode Selector */}
      <div className="space-y-1">
        <div className="text-[9px] tracking-[0.2em] text-white/45 uppercase">World Mode</div>
        <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
          {(
            [
              { id: 'live', label: 'Live Earth', icon: Radio },
              { id: 'geoplanetical', label: 'Geo 2026', icon: Globe2 },
              { id: 'hybrid', label: 'Hybrid', icon: Layers },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = worldMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeWorldMode(id)}
                className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded text-[10px] font-semibold tracking-wider transition-colors ${
                  active
                    ? 'bg-[var(--gold-primary)]/25 text-[var(--gold-primary)] border border-[var(--gold-primary)]/50'
                    : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline notice */}
      {bridge && !bridge.connected && (
        <div className="rounded-lg border border-red-500/30 bg-red-950/30 p-2.5 text-[10px] text-red-200 space-y-1">
          <div className="font-semibold">Studio Bridge Disconnected</div>
          <div className="text-red-200/75 break-words">{bridge.error}</div>
          <div className="text-white/50">
            Configure <code>GEOPLANETICAL_STUDIO_URL</code> and <code>OSIRIS_BRIDGE_KEY</code> in Osiris.
          </div>
        </div>
      )}

      {/* Save metadata */}
      {bridge?.connected && bridge.meta && (
        <div className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-2 text-[10px] space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-white/50">PRESET</span>
            <span className="text-[var(--gold-primary)] truncate">{bridge.meta.preset}</span>
          </div>
          {bridge.meta.active_save && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-white/50">SAVE</span>
              <span className="text-white/85 truncate">{bridge.meta.active_save}</span>
            </div>
          )}
        </div>
      )}

      {/* Layer Toggles */}
      <div className="space-y-1">
        <div className="text-[9px] tracking-[0.2em] text-white/45 uppercase">Geoplanetical Layers</div>
        <div className="space-y-1">
          {GEOPLANETICAL_LAYERS.map(spec => {
            const on = Boolean(activeLayers[spec.key]);
            const count = counts[spec.id] ?? bridge?.layers?.[spec.id]?.features?.length ?? 0;
            return (
              <button
                key={spec.key}
                type="button"
                onClick={() => onToggleLayer(spec.key)}
                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-left transition-colors ${
                  on
                    ? 'bg-white/[0.08] border-white/20 text-white'
                    : 'bg-black/20 border-white/[0.05] text-white/55 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: spec.color, opacity: on ? 1 : 0.35 }}
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold truncate">{spec.label}</div>
                    <div className="text-[9px] text-white/45 truncate">{spec.description}</div>
                  </div>
                </div>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-white/80 shrink-0">
                  {count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Country Dossier */}
      {selectedCountryKey && (
        <div className="rounded-lg border border-[var(--gold-primary)]/35 bg-black/50 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <Shield className="w-3.5 h-3.5 text-[var(--gold-primary)] shrink-0" />
              <span className="text-[11px] font-bold text-[var(--gold-primary)] truncate">
                {dossier?.country.name || 'Loading Dossier…'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectCountryKey(null)}
              className="text-white/50 hover:text-white"
              title="Clear selected country"
            >
              <X className="w-3 h-3" />
            </button>
          </div>

          {dossierLoading && <div className="text-[10px] text-white/50">Fetching live dossier…</div>}

          {dossier && (
            <div className="space-y-2 text-[10px]">
              <div className="grid grid-cols-2 gap-1.5">
                <div className="rounded bg-white/[0.04] px-2 py-1">
                  <div className="text-[8px] text-white/45">GDP</div>
                  <div className="font-semibold text-white">
                    {dossier.country.gdp_bn != null ? `$${dossier.country.gdp_bn.toLocaleString()}B` : 'Baseline'}
                  </div>
                </div>
                <div className="rounded bg-white/[0.04] px-2 py-1">
                  <div className="text-[8px] text-white/45">DEFENSE / BASES</div>
                  <div className="font-semibold text-white">
                    {dossier.country.mil_pct != null ? `${dossier.country.mil_pct}% · ` : ''}
                    {dossier.summary.bases_count} bases
                  </div>
                </div>
                <div className="rounded bg-white/[0.04] px-2 py-1">
                  <div className="text-[8px] text-white/45">FORMATIONS</div>
                  <div className="font-semibold text-sky-300">{dossier.summary.formations_count} active</div>
                </div>
                <div className="rounded bg-white/[0.04] px-2 py-1">
                  <div className="text-[8px] text-white/45">DEPOSITS / SPACE</div>
                  <div className="font-semibold text-emerald-300">
                    {dossier.summary.deposits_count} · {dossier.summary.spaceports_count} pads
                  </div>
                </div>
              </div>

              {(dossier.country.leader || dossier.country.regime) && (
                <div className="text-[9px] text-white/70">
                  {[dossier.country.leader, dossier.country.regime].filter(Boolean).join(' · ')}
                </div>
              )}

              {dossier.wars.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-[9px] text-red-400 font-semibold">
                    <Swords className="w-3 h-3" /> Active Conflicts ({dossier.wars.length})
                  </div>
                  {dossier.wars.slice(0, 3).map(w => (
                    <div key={w.id} className="text-[9px] text-red-200/85 truncate">
                      • {w.name} ({w.belligerents})
                    </div>
                  ))}
                </div>
              )}

              {dossier.bases.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[9px] text-amber-300/80 font-semibold">Key Bases</div>
                  <div className="max-h-24 overflow-y-auto space-y-0.5 styled-scrollbar">
                    {dossier.bases.slice(0, 8).map(b => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => onFlyTo(b.lat, b.lon, 7)}
                        className="w-full flex items-center justify-between gap-1 text-left px-1.5 py-0.5 rounded hover:bg-white/10 text-[9px]"
                      >
                        <span className="truncate text-white/85">{b.name}</span>
                        <span className="text-amber-300/80 shrink-0">{b.base_type}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <a
                href={`${studioUrl}/#country/${encodeURIComponent(dossier.country.country_key)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded bg-[var(--gold-primary)]/20 hover:bg-[var(--gold-primary)]/30 border border-[var(--gold-primary)]/45 text-[10px] font-semibold text-[var(--gold-primary)] transition-colors"
              >
                <span>Open {dossier.country.name} in Studio</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Nation Quick Search & Fly-To */}
      {bridge?.connected && (
        <div className="space-y-1.5">
          <div className="relative">
            <Search className="w-3 h-3 text-white/40 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search 212 Geoplanetical nations…"
              className="w-full pl-6 pr-2 py-1.5 rounded-lg bg-black/45 border border-white/10 text-[10px] text-white placeholder:text-white/35 focus:outline-none focus:border-[var(--gold-primary)]/60"
            />
          </div>
          <div className="max-h-40 overflow-y-auto space-y-0.5 styled-scrollbar">
            {countryList.map(feat => {
              const p = feat.properties || {};
              const ck = String(p.country_key || '');
              const coords = feat.geometry?.coordinates;
              const isSelected = ck === selectedCountryKey;
              return (
                <button
                  key={ck}
                  type="button"
                  onClick={() => {
                    onSelectCountryKey(ck);
                    if (Array.isArray(coords) && coords.length >= 2) {
                      onFlyTo(Number(coords[1]), Number(coords[0]), 4.5);
                    }
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1 rounded text-left text-[10px] transition-colors ${
                    isSelected
                      ? 'bg-[var(--gold-primary)]/20 text-[var(--gold-primary)]'
                      : 'hover:bg-white/[0.06] text-white/80'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-2.5 h-2.5 shrink-0 opacity-60" />
                    <span className="truncate">{p.name}</span>
                  </span>
                  <span className="text-[9px] text-white/45 shrink-0">
                    {p.gdp_bn != null ? `$${Number(p.gdp_bn).toLocaleString()}B` : p.iso2 || ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
