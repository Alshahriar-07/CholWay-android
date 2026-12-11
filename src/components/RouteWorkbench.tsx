import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpDown,
  Bike,
  Bookmark,
  Car,
  Check,
  ChevronRight,
  CircleDot,
  Gauge,
  Info,
  MapPin,
  Navigation2,
  Play,
  Radio,
  Search,
  Share2,
  Square,
  TriangleAlert,
  Zap,
} from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { PLACES, REGION_MAP, placeCategoryLabel } from '../lib/regions';
import { formatDistance, formatDuration, formatClock, haversine } from '../lib/geo';
import { LEVEL_COLOR, levelFor, MODEL_VERSION } from '../lib/traffic';
import type { Place, RoutePlan } from '../lib/types';
import { Badge, Button, DataNote, EmptyState, BarMeter, SectionTitle } from './ui';
import { CongestionChip, HorizonPicker, ModelNote, PredictionLegend, WeatherCard } from './panels/Shared';

export default function RouteWorkbench({ rickshaw = false }: { rickshaw?: boolean }) {
  const {
    origin,
    destination,
    setDestination,
    setOrigin,
    graph,
    routes,
    selectedRoute,
    selectRoute,
    profile,
    setProfile,
    regionId,
    setView,
    startDrive,
    stopDrive,
    drive,
    setShareDialog,
    setMode,
    setPickMode,
    setDriverMode,
    locateMe,
    locating,
    addFavoriteRoute,
    savedPlaces,
    weather,
    weatherLoading,
    horizon,
  } = useApp();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const candidates = useMemo(() => {
    const saved = savedPlaces.filter((s) => !PLACES.some((p) => p.id === s.id));
    return [...saved, ...PLACES];
  }, [savedPlaces]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return candidates
      .filter((p) => `${p.name} ${p.nameBn ?? ''} ${p.address ?? ''} ${REGION_MAP[p.regionId].name}`.toLowerCase().includes(q))
      .sort((a, b) => (a.regionId === regionId ? -1 : 0) - (b.regionId === regionId ? -1 : 0))
      .slice(0, 6);
  }, [query, candidates, regionId]);

  const available = routes.filter((r) => r.available);
  const fastest = available.reduce<RoutePlan | null>((a, b) => (!a || b.duration < a.duration ? b : a), null);

  const pick = (place: Place) => {
    setDestination(place);
    setQuery('');
    setOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Origin / destination */}
      <div className="panel-flat overflow-visible">
        <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-ok" />
          <div className="min-w-0 flex-1">
            <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">From</div>
            <div className="truncate text-[11.5px] font-semibold text-fg">{origin.name}</div>
          </div>
          <button
            onClick={locateMe}
            disabled={locating}
            className="rounded-lg border border-line px-2 py-1 text-[9.5px] font-semibold text-muted transition hover:text-fg"
            title="Use GPS location"
          >
            {locating ? 'Locating…' : 'GPS'}
          </button>
          <button
            onClick={() => {
              setPickMode('origin');
              setView('map');
            }}
            className="rounded-lg border border-line px-2 py-1 text-[9.5px] font-semibold text-muted transition hover:text-fg"
            title="Pick starting point on the map"
          >
            Map
          </button>
        </div>

        <div ref={wrapRef} className="relative">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <MapPin size={12} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted">To</div>
              <div className="flex items-center gap-1.5">
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setOpen(true);
                  }}
                  onFocus={() => setOpen(true)}
                  placeholder={destination ? destination.name : 'Search destination…'}
                  className={`hide-caret w-full bg-transparent text-[11.5px] font-semibold outline-none placeholder:font-medium placeholder:text-muted ${
                    destination ? 'text-fg' : 'text-muted'
                  }`}
                  aria-label="Destination"
                />
              </div>
            </div>
            <button
              onClick={() => {
                if (!destination) return;
                const nextOrigin = destination;
                setOrigin(nextOrigin);
                setDestination(origin);
              }}
              disabled={!destination}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line text-muted transition hover:text-fg disabled:opacity-30"
              title="Swap start and destination"
            >
              <ArrowUpDown size={11} />
            </button>
            <button
              onClick={() => {
                setPickMode('destination');
                setView('map');
              }}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line text-muted transition hover:text-fg"
              title="Pick destination on map"
            >
              <Search size={11} />
            </button>
          </div>
          {open && (
            <div className="absolute left-2 right-2 top-full z-30 overflow-hidden rounded-xl border border-line bg-surface shadow-float animate-fade-up">
              {results.length === 0 && (
                <div className="px-3 py-3 text-[10.5px] leading-relaxed text-muted">
                  {query ? 'No matching place in the local graph.' : 'Type a place, or tap the map to drop a pin.'}
                </div>
              )}
              {results.map((place) => (
                <button
                  key={place.id}
                  onClick={() => pick(place)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left transition hover:bg-elevated"
                >
                  <MapPin size={12} className="text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11.5px] font-semibold text-fg">{place.name}</span>
                    <span className="block text-[9.5px] text-muted">
                      {REGION_MAP[place.regionId].name} · {placeCategoryLabel(place.category)} · {formatDistance(haversine(origin, place))}
                    </span>
                  </span>
                  <ChevronRight size={12} className="text-muted" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Profile selection */}
      {!rickshaw && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            onClick={() => setProfile('car')}
            className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-[11px] font-semibold transition ${
              profile === 'car' ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line bg-elevated/50 text-muted'
            }`}
          >
            <Car size={13} /> Car
          </button>
          <button
            onClick={() => {
              setView('rickshaw');
            }}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-line bg-elevated/50 py-2 text-[11px] font-semibold text-muted transition hover:text-fg"
          >
            <Bike size={13} /> Rickshaw
          </button>
        </div>
      )}

      {/* Quick destinations when empty */}
      {!destination && (
        <div>
          <SectionTitle>Popular destinations</SectionTitle>
          <div className="grid grid-cols-2 gap-1.5">
            {PLACES.filter((p) => p.regionId === regionId)
              .slice(0, 4)
              .map((p) => (
                <button
                  key={p.id}
                  onClick={() => pick(p)}
                  className="rounded-lg border border-line bg-elevated/40 px-2.5 py-2 text-left text-[10.5px] font-semibold text-fg transition hover:border-accent/35"
                >
                  <span className="flex items-center gap-1.5">
                    <ArrowRight size={10} className="text-accent" /> <span className="truncate">{p.name}</span>
                  </span>
                  <span className="mt-0.5 block pl-[16px] text-[9px] font-medium text-muted">
                    {formatDistance(haversine(origin, p))}
                  </span>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* Route options */}
      {destination && (
        <div>
          <SectionTitle
            icon={<Gauge size={12} />}
            action={<HorizonPicker />}
          >
            Route options
          </SectionTitle>
          <div className="space-y-2">
            {available.map((plan) => (
              <RouteCard
                key={plan.key}
                plan={plan}
                selected={selectedRoute?.key === plan.key}
                onSelect={() => selectRoute(plan.key)}
                graph={graph}
                fastestKey={fastest?.key}
                rickshaw={rickshaw}
              />
            ))}
            {!available.length && (
              <EmptyState
                icon={<TriangleAlert size={20} />}
                title={rickshaw ? 'No rickshaw-accessible route' : 'No drivable route found'}
                detail={
                  rickshaw
                    ? 'Rickshaws are prohibited on highways and intercity roads. Pick a destination within this region — TRAFFICMIND AI will never route a rickshaw where access is not established.'
                    : 'This destination is outside the connected local graph. Try a place inside a downloaded region.'
                }
                action={
                  rickshaw ? (
                    <Button size="sm" variant="soft" onClick={() => setView('navigate')}>
                      Plan by car instead
                    </Button>
                  ) : undefined
                }
              />
            )}
          </div>
          {available.length > 0 && (
            <div className="mt-2.5">
              <PredictionLegend />
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      {destination && selectedRoute?.available && (
        <div className="space-y-2">
          {drive ? (
            <div className="rounded-xl border border-accent/30 bg-accentSoft p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-accent">
                    Demo drive {drive.active ? 'in progress' : 'paused'} · {Math.round(drive.progress * 100)}%
                  </div>
                  <div className="mt-1 truncate text-[11px] text-fg">{destination.name}</div>
                </div>
                <Button size="sm" variant="secondary" icon={<Square size={11} />} onClick={stopDrive}>
                  End
                </Button>
              </div>
              <div className="mt-2">
                <BarMeter value={drive.progress} color="var(--accent)" />
              </div>
              <div className="mt-1 text-[9.5px] text-muted">
                Simulated movement · ETA recalculated with predicted traffic, not live vehicle data.
              </div>
            </div>
          ) : (
            <Button
              size="lg"
              className="w-full"
              icon={<Play size={15} />}
              onClick={startDrive}
            >
              Start demo navigation
            </Button>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <Button
              variant="secondary"
              size="md"
              icon={<Share2 size={13} />}
              onClick={() => setShareDialog('route')}
            >
              Share route
            </Button>
            <Button
              variant="secondary"
              size="md"
              icon={<Radio size={13} />}
              onClick={() => setShareDialog('live')}
            >
              Live share
            </Button>
            <Button
              variant="ghost"
              size="md"
              icon={<Bookmark size={13} />}
              onClick={() => addFavoriteRoute(destination.name)}
            >
              Save route
            </Button>
            {rickshaw ? (
              <Button
                variant="soft"
                size="md"
                icon={<Zap size={13} />}
                onClick={() => setDriverMode(true)}
              >
                Driver mode
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="md"
                icon={<Navigation2 size={13} />}
                onClick={() => setMode('traffic')}
              >
                Traffic route
              </Button>
            )}
          </div>
          <p className="text-center text-[9.5px] leading-relaxed text-muted">
            {formatDistance(selectedRoute.distance)} · ETA {formatDuration(selectedRoute.duration)} ·{' '}
            {Math.round(selectedRoute.congestion * 100)}% average load · arrival{' '}
            {formatClock(Date.now() + selectedRoute.duration * 1000)}
          </p>
        </div>
      )}

      {destination && (
        <div className="space-y-2 border-t border-line pt-3">
          {!rickshaw && (
            <details className="group">
              <summary className="flex cursor-pointer items-center justify-between text-[10.5px] font-semibold text-muted">
                Weather-aware routing
                <ChevronRight size={12} className="transition group-open:rotate-90" />
              </summary>
              <div className="mt-2">
                <WeatherCard snapshot={weather} loading={weatherLoading} />
              </div>
            </details>
          )}
          <ModelNote horizon={horizon} />
        </div>
      )}
    </div>
  );
}

function RouteCard({
  plan,
  selected,
  onSelect,
  graph,
  fastestKey,
  rickshaw,
}: {
  plan: RoutePlan;
  selected: boolean;
  onSelect: () => void;
  graph: ReturnType<typeof useApp>['graph'];
  fastestKey?: string;
  rickshaw: boolean;
}) {
  const level = levelFor(plan.congestion);
  const color = LEVEL_COLOR[level];
  const via = useMemo(() => {
    const names = plan.edgeIds
      .map((id) => graph.edges[id])
      .sort((a, b) => b.length - a.length)
      .map((e) => e.name);
    return Array.from(new Set(names)).slice(0, 2).join(' · ');
  }, [plan.edgeIds, graph]);

  const aliasLabels = plan.aliases
    .map((a) => (a === 'traffic' ? 'Traffic-aware' : a === 'weather' ? 'Weather-aware' : a === 'balanced' ? 'Balanced' : a === 'shortest' ? 'Shortest' : 'Fastest'))
    .join(' · ');

  return (
    <button
      onClick={onSelect}
      className={`w-full rounded-xl border p-3 text-left transition ${
        selected ? 'border-accent/45 bg-accentSoft/60 shadow-soft' : 'border-line bg-elevated/40 hover:border-muted/30'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="grid h-5 w-5 place-items-center rounded-full text-white"
            style={{ background: plan.color }}
          >
            {selected && <Check size={11} strokeWidth={3} />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[12px] font-bold text-fg">{plan.label}</span>
              {plan.key === fastestKey && <Badge tone="accent">Fastest</Badge>}
              {plan.aliases.length > 0 && <span className="text-[9px] text-muted">+ {aliasLabels}</span>}
            </div>
            <div className="mt-0.5 truncate text-[9.5px] text-muted">
              {via || 'Local streets'}
            </div>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className="font-display text-[16px] font-semibold leading-none text-fg">
            {formatDuration(plan.duration)}
          </div>
          <div className="mt-0.5 text-[9.5px] text-muted">{formatDistance(plan.distance)}</div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center gap-2">
        <BarMeter value={plan.congestion} color={color} className="flex-1" />
        <span className="shrink-0 text-[9.5px] font-semibold" style={{ color }}>
          {Math.round(plan.congestion * 100)}% load · {level}
        </span>
      </div>

      {plan.warnings.length > 0 && (
        <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-bg/50 px-2 py-1.5 text-[9.5px] leading-snug text-muted">
          <Info size={10} className="mt-[1px] shrink-0 text-accent" />
          <span>
            {plan.warnings[0]}
            {plan.warnings.length > 1 ? ` · ${plan.warnings.length - 1} more` : ''}
          </span>
        </div>
      )}

      {selected && rickshaw && (
        <div className="mt-2 flex items-center gap-1.5 text-[9.5px] font-semibold text-ok">
          <CircleDot size={10} /> Rickshaw-permitted streets only · no highways or pedestrian-only roads
        </div>
      )}
    </button>
  );
}

export function RickshawRules() {
  return (
    <div className="rounded-xl border border-line bg-elevated/40 p-3">
      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
        <Bike size={12} /> Routing constraints applied
      </div>
      <ul className="mt-2 space-y-1.5 text-[10.5px] text-muted">
        {[
          'Highways and expressways excluded for three-wheelers',
          'Roads with rickshaw restrictions are never used',
          'Narrow lanes and local streets preferred',
          'Verified closures and diversions avoided',
          'Pedestrian-only roads always excluded',
        ].map((rule) => (
          <li key={rule} className="flex items-start gap-1.5">
            <Check size={11} className="mt-[2px] shrink-0 text-ok" />
            <span>{rule}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 border-t border-line pt-2 text-[9.5px] leading-relaxed text-muted/80">
        Pedal rickshaws follow the same access rules; permitted electric rickshaws are treated as
        three-wheelers. Access is checked against the local graph, not national law.
      </p>
    </div>
  );
}

export { DataNote, MODEL_VERSION };
