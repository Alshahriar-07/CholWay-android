import { useMemo, useState } from 'react';
import { BarChart3, Brain, Clock3, FlaskConical, Gauge, Play, Signal, TriangleAlert, Waves } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { AreaTrend, Badge, BarMeter, Button, DataNote, MiniBars, SectionTitle, StatCard } from '../components/ui';
import { REGIONS } from '../lib/regions';
import {
  averageCongestion,
  bottlenecks,
  confidenceLabel,
  HORIZONS,
  hourTrend,
  incidentStats,
  MODEL_SOURCE,
  MODEL_VERSION,
  predictAll,
  regionCongestionNow,
  unusualPatterns,
} from '../lib/traffic';
import { INCIDENT_META } from '../lib/incidents';
import { runSignalSimulation, type SignalConfig, type SignalResult } from '../lib/simulation';
import { formatDistance, formatDuration } from '../lib/geo';

export default function AnalyticsView() {
  const { graph, regionId, setRegion, region, now, horizon, incidents } = useApp();

  const preds = useMemo(() => predictAll(graph, now, horizon, regionId), [graph, now, horizon, regionId]);
  const avg = averageCongestion(preds);
  const stats = regionCongestionNow(graph, regionId, now, horizon);
  const trend = useMemo(() => hourTrend(regionId, 0), [regionId]);
  const worst = useMemo(() => bottlenecks(graph, regionId, now, horizon, 6), [graph, regionId, now, horizon]);
  const anomalies = useMemo(() => unusualPatterns(graph, regionId, now, horizon, 20), [graph, regionId, now, horizon]);
  const inc = incidentStats(incidents, regionId);

  const regional = useMemo(
    () =>
      REGIONS.map((r) => ({
        region: r,
        ...regionCongestionNow(graph, r.id, now, horizon),
      })),
    [graph, now, horizon],
  );

  const horizonRows = useMemo(
    () =>
      HORIZONS.map((h) => {
        const list = Object.values(predictAll(graph, now, h, regionId));
        const congestion = list.reduce((s, p) => s + p.congestion, 0) / Math.max(1, list.length);
        const confidence = list.reduce((s, p) => s + p.confidence, 0) / Math.max(1, list.length);
        return { horizon: h, congestion, confidence };
      }),
    [graph, now, regionId],
  );

  const incidentBars = Object.entries(inc.byCategory).map(([cat, count]) => ({
    label: INCIDENT_META[cat as keyof typeof INCIDENT_META]?.label ?? cat,
    value: count,
    color: INCIDENT_META[cat as keyof typeof INCIDENT_META]?.color ?? '#FF7A1A',
  }));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent">Traffic intelligence</div>
          <h1 className="mt-1 font-display text-[26px] font-semibold text-fg">Analytics & simulation</h1>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted">
            Regional congestion trends, corridor bottlenecks and an experimental signal timing sandbox.
            All figures come from TRAFFICMIND AI’s simulated prediction model, not live sensors.
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-1 overflow-x-auto no-scrollbar">
            {REGIONS.map((r) => (
              <button
                key={r.id}
                onClick={() => setRegion(r.id)}
                className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                  regionId === r.id ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
          <Badge tone="warn" dot>
            {MODEL_SOURCE} · {MODEL_VERSION}
          </Badge>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <StatCard
          label="Predicted congestion"
          value={`${Math.round(avg * 100)}%`}
          tone={avg > 0.6 ? 'danger' : avg > 0.4 ? 'warn' : 'ok'}
          hint={`${horizon}-min horizon · ${confidenceLabel(horizonRows.find((h) => h.horizon === horizon)?.confidence ?? 0.8)}`}
          icon={<Gauge size={13} />}
        />
        <StatCard
          label="Avg modelled speed"
          value={Math.round(stats.avgSpeed)}
          unit="km/h"
          hint={`${Object.keys(preds).length} edges in ${region.name}`}
          icon={<Waves size={13} />}
        />
        <StatCard
          label="Active incidents"
          value={inc.total}
          tone={inc.total > 3 ? 'warn' : 'neutral'}
          hint={`${Object.keys(inc.byCategory).length} categories · community reported`}
          icon={<TriangleAlert size={13} />}
        />
        <StatCard
          label="Unusual patterns"
          value={anomalies.length}
          tone={anomalies.length ? 'warn' : 'ok'}
          hint="Deviations from the hourly baseline"
          icon={<Brain size={13} />}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <div className="panel p-4 lg:col-span-3">
          <SectionTitle
            icon={<BarChart3 size={12} />}
            action={<Badge tone="neutral">Predicted demand · 24h</Badge>}
          >
            Congestion trend
          </SectionTitle>
          <AreaTrend
            data={trend.map((t) => ({ label: `${t.hour}`, value: t.demand }))}
            height={150}
            labelEvery={4}
            valueSuffix="%"
          />
          <div className="mt-1 flex items-center justify-between text-[9.5px] text-muted">
            <span>0:00</span>
            <span>Morning peak 9:00 · Evening peak 19:00</span>
            <span>23:00</span>
          </div>
          <div className="mt-3">
            <DataNote>
              Deterministic time-of-day demand curve with weekend and Friday-prayer adjustments. Values are a
              simulated index, not observed vehicle counts.
            </DataNote>
          </div>
        </div>

        <div className="panel p-4 lg:col-span-2">
          <SectionTitle icon={<Waves size={12} />}>Regional comparison</SectionTitle>
          <div className="space-y-2.5">
            {regional.map((r) => (
              <button
                key={r.region.id}
                onClick={() => setRegion(r.region.id)}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className={r.region.id === regionId ? 'font-semibold text-fg' : 'text-muted'}>{r.region.name}</span>
                  <span className="font-semibold text-fg">
                    {Math.round(r.congestion * 100)}% · {Math.round(r.avgSpeed)} km/h
                  </span>
                </div>
                <div className="mt-1">
                  <BarMeter value={r.congestion} color={r.congestion > 0.7 ? '#EF4444' : r.congestion > 0.5 ? '#FF9A3D' : '#22C55E'} />
                </div>
              </button>
            ))}
          </div>
          <div className="mt-3 border-t border-line pt-3">
            <SectionTitle>Incidents by category</SectionTitle>
            {incidentBars.length ? (
              <MiniBars items={incidentBars} />
            ) : (
              <p className="text-[10.5px] text-muted">No active reported incidents in this region.</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="panel p-4">
          <SectionTitle icon={<Clock3 size={12} />} action={<span className="text-[9.5px] text-muted">simulated</span>}>
            Prediction confidence by horizon
          </SectionTitle>
          <div className="overflow-hidden rounded-xl border border-line">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-elevated/60 text-[9px] uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Horizon</th>
                  <th className="px-3 py-2">Avg load</th>
                  <th className="px-3 py-2">Confidence</th>
                  <th className="px-3 py-2">Level</th>
                </tr>
              </thead>
              <tbody>
                {horizonRows.map((row) => (
                  <tr key={row.horizon} className="border-t border-line">
                    <td className="px-3 py-2 font-semibold text-fg">
                      {row.horizon < 60 ? `${row.horizon} min` : `${row.horizon / 60} hr`}
                    </td>
                    <td className="px-3 py-2 text-muted">{Math.round(row.congestion * 100)}%</td>
                    <td className="px-3 py-2 text-muted">{Math.round(row.confidence * 100)}%</td>
                    <td className="px-3 py-2">
                      <Badge tone={row.congestion > 0.76 ? 'danger' : row.congestion > 0.56 ? 'warn' : 'ok'}>
                        {row.congestion > 0.76 ? 'Severe' : row.congestion > 0.56 ? 'Heavy' : row.congestion > 0.34 ? 'Moderate' : 'Light'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[9.5px] leading-relaxed text-muted">
            Confidence decreases with the prediction horizon. Short-horizon outputs are more stable but
            remain model estimates.
          </p>
        </div>

        <div className="panel p-4">
          <SectionTitle icon={<Gauge size={12} />}>Corridor bottlenecks</SectionTitle>
          <div className="space-y-2">
            {worst.map((b) => (
              <div key={b.edge.id} className="rounded-xl border border-line bg-elevated/40 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11.5px] font-semibold text-fg">{b.edge.name}</span>
                  <span className="shrink-0 text-[10px] font-semibold text-muted">{b.edge.cls}</span>
                </div>
                <div className="mt-1.5 flex items-center gap-2">
                  <BarMeter value={b.prediction.congestion} color={b.prediction.congestion > 0.76 ? '#EF4444' : '#FF9A3D'} className="flex-1" />
                  <span className="w-16 shrink-0 text-right text-[9.5px] text-muted">
                    {Math.round(b.prediction.congestion * 100)}% · {Math.round(b.prediction.confidence * 100)}%
                  </span>
                </div>
                <div className="mt-1 text-[9px] leading-snug text-muted/80">{b.reason}</div>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <DataNote>{MODEL_SOURCE} {MODEL_VERSION} · updated with the 15-minute demand bucket.</DataNote>
          </div>
        </div>
      </div>

      <SignalSimulator regionId={regionId} />

      <div className="mt-4 rounded-xl border border-line bg-surface/50 p-4">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
          <FlaskConical size={12} /> Data provenance
        </div>
        <div className="mt-2 grid gap-2 text-[10.5px] leading-relaxed text-muted sm:grid-cols-2">
          <p>
            <span className="font-semibold text-fg">Traffic:</span> deterministic simulation (demand curve ×
            road-class capacity × region factor + seeded variation). Not a live traffic feed.
          </p>
          <p>
            <span className="font-semibold text-fg">Weather:</span> Open-Meteo current conditions when online,
            clearly timestamped; simulated fallback when offline.
          </p>
          <p>
            <span className="font-semibold text-fg">Incidents:</span> community reports stored locally, with
            verification statuses. Sample items are labelled “Sample”.
          </p>
          <p>
            <span className="font-semibold text-fg">Graph:</span> TRAFFICMIND AI demo road graph for Dhaka, Savar,
            Gazipur and Chattogram with per-vehicle access flags. {formatDistance(41200)} of modelled roads, {Object.keys(graph.edges).length} segments.
          </p>
        </div>
      </div>
    </div>
  );
}

function SignalSimulator({ regionId }: { regionId: string }) {
  const { graph, pushToast } = useApp();
  const junctions = useMemo(() => {
    return Object.values(graph.nodes)
      .filter((n) => n.regionId === regionId && n.degree >= 3)
      .slice(0, 10)
      .map((n) => {
        const first = graph.adjacency[n.id]?.[0];
        const label = first ? graph.edges[first.edgeId]?.name : 'Junction';
        return { id: n.id, label: `${label} junction` };
      });
  }, [graph, regionId]);

  const [nodeId, setNodeId] = useState(junctions[0]?.id ?? '');
  const [config, setConfig] = useState<SignalConfig>({
    cycleSeconds: 90,
    greenSplit: 0.5,
    arrivalRate: 20,
    crossArrivalRate: 12,
    saturationFlow: 45,
  });
  const [result, setResult] = useState<SignalResult | null>(null);

  const run = () => {
    setResult(runSignalSimulation(config, 40, (nodeId.length * 97 + 1337) % 9999));
    pushToast('info', 'Simulation complete', 'Hypothetical results only — no real signal was changed.');
  };

  return (
    <div className="mt-4 panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-accent">
            <Signal size={12} /> Experimental simulator
          </div>
          <h2 className="mt-1 font-display text-[18px] font-semibold text-fg">Signal timing optimisation</h2>
          <p className="mt-0.5 max-w-lg text-[10.5px] leading-relaxed text-muted">
            Explore how cycle length and green split change hypothetical queue delay at a modelled junction.
          </p>
        </div>
        <Badge tone="warn" dot>
          Simulation only · never controls real signals
        </Badge>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Junction</label>
            <select
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              className="w-full rounded-xl border border-line bg-elevated/50 px-3 py-2 text-[11.5px] text-fg outline-none focus:border-accent/50"
            >
              {junctions.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.label}
                </option>
              ))}
            </select>
          </div>
          <Slider
            label="Cycle length"
            value={config.cycleSeconds}
            min={60}
            max={180}
            step={10}
            unit="s"
            onChange={(v) => setConfig((c) => ({ ...c, cycleSeconds: v }))}
          />
          <Slider
            label="Green split (primary road)"
            value={Math.round(config.greenSplit * 100)}
            min={20}
            max={80}
            step={5}
            unit="%"
            onChange={(v) => setConfig((c) => ({ ...c, greenSplit: v / 100 }))}
          />
          <div className="grid grid-cols-3 gap-2">
            <NumberField
              label="Arrival / min"
              value={config.arrivalRate}
              onChange={(v) => setConfig((c) => ({ ...c, arrivalRate: v }))}
            />
            <NumberField
              label="Cross / min"
              value={config.crossArrivalRate}
              onChange={(v) => setConfig((c) => ({ ...c, crossArrivalRate: v }))}
            />
            <NumberField
              label="Saturation / min"
              value={config.saturationFlow}
              onChange={(v) => setConfig((c) => ({ ...c, saturationFlow: v }))}
            />
          </div>
          <Button icon={<Play size={13} />} onClick={run} className="w-full">
            Run 40-cycle simulation
          </Button>
        </div>

        <div className="rounded-xl border border-line bg-elevated/40 p-3.5">
          {result ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Simulated impact</span>
                <Badge tone="ok">−{result.delaySaved}s avg delay</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-line bg-surface/60 p-2.5">
                  <div className="text-[9px] uppercase tracking-wide text-muted">Baseline delay</div>
                  <div className="mt-1 font-display text-[20px] font-semibold text-fg">{result.baselineDelay}s</div>
                </div>
                <div className="rounded-lg border border-line bg-surface/60 p-2.5">
                  <div className="text-[9px] uppercase tracking-wide text-muted">Optimised delay</div>
                  <div className="mt-1 font-display text-[20px] font-semibold text-ok">{result.optimisedDelay}s</div>
                </div>
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[10px] text-muted">
                  <span>Baseline queue</span>
                  <span>{result.baselineQueue} veh</span>
                </div>
                <BarMeter value={Math.min(1, result.baselineQueue / Math.max(1, result.baselineQueue + result.optimisedQueue))} color="#FF9A3D" />
                <div className="mb-1 mt-2 flex justify-between text-[10px] text-muted">
                  <span>Optimised queue</span>
                  <span>{result.optimisedQueue} veh</span>
                </div>
                <BarMeter value={Math.min(1, result.optimisedQueue / Math.max(1, result.baselineQueue + result.optimisedQueue))} color="#22C55E" />
              </div>
              <div className="rounded-lg border border-accent/25 bg-accentSoft p-2.5 text-[10.5px] leading-relaxed text-accent">
                {result.suggestion}
              </div>
              <div className="flex justify-between text-[9.5px] text-muted">
                <span>Throughput: {result.throughput} veh/hr</span>
                <span>{result.cyclesSimulated} cycles</span>
              </div>
              <DataNote>
                Hypothetical queueing model using deterministic arrivals. Not a traffic-engineering study and
                never connected to signal infrastructure.
              </DataNote>
            </div>
          ) : (
            <div className="grid h-full min-h-[220px] place-content-center gap-2 text-center">
              <FlaskConical size={24} className="mx-auto text-muted" />
              <div className="text-[12px] font-semibold text-fg">No simulation yet</div>
              <p className="mx-auto max-w-[240px] text-[10.5px] leading-relaxed text-muted">
                Adjust the junction parameters and run the sandbox to compare baseline and optimised delay.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[10px]">
        <span className="font-semibold text-muted">{label}</span>
        <span className="font-mono text-[10.5px] text-fg">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        className="trafficmind-range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
      />
    </div>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[9px] uppercase tracking-wide text-muted">{label}</span>
      <input
        type="number"
        min={1}
        max={120}
        value={value}
        onChange={(e) => onChange(Math.max(1, Math.min(120, Number(e.target.value) || 1)))}
        className="w-full rounded-lg border border-line bg-surface px-2 py-1.5 text-[11px] text-fg outline-none focus:border-accent/50"
      />
    </label>
  );
}
