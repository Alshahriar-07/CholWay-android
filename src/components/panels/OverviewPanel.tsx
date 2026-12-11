import { useMemo } from 'react';
import { Bike, Download, Gauge, Navigation2, Plus, TriangleAlert, Waypoints } from 'lucide-react';
import { useApp } from '../../state/AppProvider';
import {
  averageCongestion,
  bottlenecks,
  incidentStats,
  MODEL_VERSION,
  predictAll,
  regionCongestionNow,
  unusualPatterns,
} from '../../lib/traffic';
import { SECTION_COLORS } from './colors';
import { Badge, SectionTitle, StatCard } from '../ui';
import {
  BottleneckRow,
  CongestionChip,
  HorizonPicker,
  IncidentRow,
  ModelNote,
  PredictionLegend,
  QuickAction,
  WeatherCard,
} from './Shared';
import { formatAgo } from '../../lib/geo';
import { visibleIncidents } from '../../lib/incidents';

export default function OverviewPanel({ onOpenOffline }: { onOpenOffline: () => void }) {
  const {
    graph,
    region,
    regionId,
    now,
    horizon,
    incidents,
    weather,
    weatherLoading,
    setView,
    openIncidentComposer,
    setDestination,
    destination,
    online,
    offlineRegions,
  } = useApp();

  const preds = useMemo(() => predictAll(graph, now, horizon, regionId), [graph, now, horizon, regionId]);
  const avg = averageCongestion(preds);
  const stats = regionCongestionNow(graph, regionId, now, horizon);
  const worst = useMemo(() => bottlenecks(graph, regionId, now, horizon, 4), [graph, regionId, now, horizon]);
  const anomalies = useMemo(() => unusualPatterns(graph, regionId, now, horizon, 2), [graph, regionId, now, horizon]);
  const inc = incidentStats(incidents, regionId);
  const activeIncidents = visibleIncidents(incidents).filter((i) => i.regionId === regionId).slice(0, 3);
  const saved = offlineRegions.some((r) => r.regionId === regionId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Live dashboard</div>
          <div className="mt-0.5 flex items-center gap-2">
            <h2 className="font-display text-[19px] font-semibold text-fg">{region.name}</h2>
            <span className="text-[11px] text-muted">{region.nameBn}</span>
          </div>
        </div>
        <Badge tone="accent" dot>
          {MODEL_VERSION}
        </Badge>
      </div>

      <div className="rounded-2xl border border-line bg-elevated/50 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <SectionTitle icon={<Gauge size={12} />}>Predicted congestion</SectionTitle>
          <HorizonPicker />
        </div>
        <div className="flex items-center gap-4">
          <GaugeRing value={avg} />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <CongestionChip value={avg} showConfidence />
              <Badge tone="info">{horizon}m ahead</Badge>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-line bg-surface/60 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wide text-muted">Avg speed</div>
                <div className="mt-0.5 font-display text-[15px] font-semibold text-fg">
                  {Math.round(stats.avgSpeed)} <span className="text-[9px] text-muted">km/h</span>
                </div>
              </div>
              <div className="rounded-lg border border-line bg-surface/60 px-2.5 py-2">
                <div className="text-[9px] uppercase tracking-wide text-muted">Active reports</div>
                <div className="mt-0.5 font-display text-[15px] font-semibold text-fg">{inc.total}</div>
              </div>
            </div>
            <PredictionLegend />
          </div>
        </div>
        <div className="mt-3">
          <ModelNote horizon={horizon} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <StatCard
          label="Modelled edges"
          value={Object.keys(preds).length}
          hint={`${region.gridLabel} · graph nodes ${Object.values(graph.nodes).filter((n) => n.regionId === regionId).length}`}
          icon={<Waypoints size={13} />}
        />
        <StatCard
          label="Avg confidence"
          value={`${Math.round((Object.values(preds).reduce((s, p) => s + p.confidence, 0) / Math.max(1, Object.keys(preds).length)) * 100)}%`}
          tone="ok"
          hint={`${horizon}-min horizon · simulated`}
        />
      </div>

      <WeatherCard snapshot={weather} loading={weatherLoading} />

      <div>
        <SectionTitle action={<span className="text-[9.5px] text-muted">weighted by length</span>}>
          Bottlenecks
        </SectionTitle>
        <div className="space-y-2">
          {worst.map((b) => (
            <BottleneckRow
              key={b.edge.id}
              name={b.edge.name}
              congestion={b.prediction.congestion}
              confidence={b.prediction.confidence}
              reason={b.reason}
              rickshawOk={b.edge.rickshawOk}
            />
          ))}
          {!worst.length && <p className="text-[11px] text-muted">No heavy bottlenecks predicted right now.</p>}
        </div>
      </div>

      {anomalies.length > 0 && (
        <div>
          <SectionTitle>Unusual patterns</SectionTitle>
          <div className="space-y-1.5">
            {anomalies.map((a) => (
              <div key={a.edge.id} className="flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/5 p-2.5">
                <TriangleAlert size={13} className="mt-0.5 shrink-0 text-warn" />
                <div className="min-w-0 text-[10.5px] leading-snug">
                  <div className="font-semibold text-fg">{a.edge.name}</div>
                  <div className="text-muted">
                    {Math.round(a.prediction.congestion * 100)}% load deviates from this hour’s baseline ·
                    confidence {Math.round(a.prediction.confidence * 100)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <SectionTitle
          action={
            <button
              onClick={openIncidentComposer}
              className="flex items-center gap-1 text-[10px] font-semibold text-accent hover:underline"
            >
              <Plus size={11} /> Report
            </button>
          }
        >
          Incidents in {region.name}
        </SectionTitle>
        <div className="space-y-2">
          {activeIncidents.map((incident) => (
            <IncidentRow key={incident.id} incident={incident} compact />
          ))}
          {!activeIncidents.length && (
            <div className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-[10.5px] text-muted">
              No active reports. Community reports appear here after submission.
            </div>
          )}
        </div>
      </div>

      <div>
        <SectionTitle>Quick actions</SectionTitle>
        <div className="grid grid-cols-2 gap-2">
          <QuickAction
            icon={<Navigation2 size={15} />}
            label="Plan a route"
            detail="Compare 5 route strategies"
            onClick={() => {
              if (destination) setView('navigate');
              else setView('navigate');
            }}
          />
          <QuickAction icon={<Bike size={15} />} label="Rickshaw mode" detail="Restricted-road aware" onClick={() => setView('rickshaw')} />
          <QuickAction
            icon={<TriangleAlert size={15} />}
            label="Report incident"
            detail="Accident, flood, closure"
            onClick={openIncidentComposer}
          />
          <QuickAction
            icon={<Download size={15} />}
            label={saved ? 'Offline ready' : 'Download region'}
            detail={saved ? 'Graph saved in IndexedDB' : 'Route without internet'}
            onClick={onOpenOffline}
          />
        </div>
      </div>

      {!online && (
        <div className="rounded-xl border border-warn/30 bg-warn/5 p-3 text-[10.5px] leading-relaxed text-warn">
          You are offline. Routing uses the locally stored graph; missing base-map tiles fall back to
          downloaded data.{saved ? '' : ' Download this region from Offline maps before you travel.'}
        </div>
      )}
    </div>
  );
}

function GaugeRing({ value }: { value: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const color = value >= 0.78 ? SECTION_COLORS.danger : value >= 0.58 ? '#F0713C' : value >= 0.34 ? '#F2B63A' : '#35C48B';
  return (
    <div className="relative h-[104px] w-[104px] shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--line)" strokeWidth="7" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))}
          style={{ transition: 'stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="font-display text-[24px] font-semibold leading-none text-fg">{Math.round(value * 100)}%</div>
        <div className="mt-0.5 text-[8.5px] uppercase tracking-[0.12em] text-muted">load</div>
      </div>
    </div>
  );
}
