import type { ReactNode } from 'react';
import { CloudRain, Droplets, RefreshCw, TriangleAlert, Wind, ThumbsUp, ThumbsDown, CheckCircle2, Clock } from 'lucide-react';
import type { Horizon, Incident, WeatherSnapshot } from '../../lib/types';
import { useApp } from '../../state/AppProvider';
import { Badge, BarMeter, DataNote, SectionTitle, Segmented } from '../ui';
import { MODEL_VERSION, HORIZONS, levelFor, LEVEL_COLOR, confidenceLabel } from '../../lib/traffic';
import { INCIDENT_META, STATUS_META } from '../../lib/incidents';
import { formatAgo, formatClock } from '../../lib/geo';
import { weatherAgeLabel } from '../../lib/weather';

export function HorizonPicker() {
  const { horizon, setHorizon } = useApp();
  return (
    <Segmented<`${Horizon}`>
      size="sm"
      value={`${horizon}`}
      onChange={(v) => setHorizon(Number(v) as Horizon)}
      options={HORIZONS.map((h) => ({
        value: `${h}` as `${Horizon}`,
        label: h < 60 ? `${h}m` : `${h / 60}h`,
        title: `Predict ${h} minutes ahead`,
      }))}
    />
  );
}

export function ModelNote({ horizon }: { horizon: Horizon }) {
  return (
    <DataNote>
      Simulated prediction · model {MODEL_VERSION} · {horizon}-minute horizon · generated{' '}
      {formatClock(Date.now())}. Not a live traffic feed.
    </DataNote>
  );
}

export function ConfidenceChip({ value }: { value: number }) {
  return (
    <Badge tone={value >= 0.85 ? 'ok' : value >= 0.7 ? 'info' : 'warn'}>
      {confidenceLabel(value)} · {Math.round(value * 100)}%
    </Badge>
  );
}

export function CongestionChip({ value, showConfidence }: { value: number; showConfidence?: boolean }) {
  const level = levelFor(value);
  const label = level === 'low' ? 'Light' : level === 'moderate' ? 'Moderate' : level === 'heavy' ? 'Heavy' : 'Severe';
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px] font-semibold leading-none"
      style={{
        color: LEVEL_COLOR[level],
        borderColor: `${LEVEL_COLOR[level]}44`,
        background: `${LEVEL_COLOR[level]}14`,
      }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[level] }} />
      {label}
      {showConfidence && <span className="opacity-70">{Math.round(value * 100)}%</span>}
    </span>
  );
}

export function WeatherCard({ snapshot, loading }: { snapshot: WeatherSnapshot | null; loading: boolean }) {
  const { refreshWeather, region, profile, setView, setMode, online } = useApp();

  if (!snapshot) {
    return (
      <div className="rounded-xl border border-line bg-elevated/50 p-3 text-[11px] text-muted">
        {loading ? 'Loading weather…' : 'Weather unavailable — routing continues with simulated conditions.'}
      </div>
    );
  }

  const floodTone = snapshot.floodRisk === 'high' ? 'danger' : snapshot.floodRisk === 'moderate' ? 'warn' : 'ok';

  return (
    <div className="rounded-xl border border-line bg-elevated/55 p-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted">
            <CloudRain size={12} /> {region.name} weather
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-[23px] font-semibold leading-none text-fg">
              {Math.round(snapshot.tempC)}°C
            </span>
            <span className="text-[11.5px] text-muted">{snapshot.condition}</span>
          </div>
        </div>
        <button
          onClick={refreshWeather}
          className="grid h-7 w-7 place-items-center rounded-lg border border-line text-muted transition hover:text-fg"
          title="Refresh weather"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2 text-[10px] text-muted">
        <div className="flex items-center gap-1">
          <Droplets size={11} /> {snapshot.rainMm.toFixed(1)} mm
        </div>
        <div className="flex items-center gap-1">
          <CloudRain size={11} /> {snapshot.probability}%
        </div>
        <div className="flex items-center gap-1">
          <Wind size={11} /> {Math.round(snapshot.windKph)} km/h
        </div>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <Badge tone={snapshot.source === 'simulated' ? 'warn' : 'info'} dot>
          {snapshot.source === 'simulated' ? 'Simulated weather' : 'Open-Meteo live'}
        </Badge>
        <Badge tone={floodTone as 'danger' | 'warn' | 'ok'}>Flood risk: {snapshot.floodRisk}</Badge>
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="text-[9.5px] leading-tight text-muted/80">{weatherAgeLabel(snapshot)}</span>
        <button
          onClick={() => {
            if (profile === 'car') {
              setView('navigate');
              setTimeout(() => setMode('weather'), 0);
            } else {
              setView('rickshaw');
            }
          }}
          className="text-[10px] font-semibold text-accent hover:underline"
        >
          Weather-aware route →
        </button>
      </div>
      {!online && (
        <div className="mt-2 flex items-center gap-1 text-[9.5px] text-warn">
          <TriangleAlert size={10} /> Offline: showing last known or simulated conditions.
        </div>
      )}
    </div>
  );
}

export function IncidentRow({
  incident,
  compact = false,
  onVote,
}: {
  incident: Incident;
  compact?: boolean;
  onVote?: (dir: 'confirm' | 'deny') => void;
}) {
  const meta = INCIDENT_META[incident.category];
  const status = STATUS_META[incident.status];
  return (
    <div className="rounded-xl border border-line bg-elevated/50 p-3">
      <div className="flex items-start gap-2.5">
        <span
          className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold"
          style={{ background: `${meta.color}18`, color: meta.color }}
        >
          {meta.label[0]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11.5px] font-semibold text-fg">{meta.label}</span>
                {incident.roadName && <span className="truncate text-[10px] text-muted">· {incident.roadName}</span>}
                {incident.source === 'sample' && <Badge tone="neutral">Sample</Badge>}
              </div>
              <p className={`mt-1 text-[11px] leading-snug text-muted ${compact ? 'line-clamp-2' : ''}`}>
                {incident.description}
              </p>
            </div>
            <span
              className="shrink-0 rounded-full border px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide"
              style={{ color: status.color, borderColor: `${status.color}44`, background: `${status.color}12` }}
            >
              {status.label}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[9.5px] text-muted">
            <span className="flex items-center gap-1">
              <Clock size={9} /> {formatAgo(incident.updatedAt)}
            </span>
            <span>· {incident.reporterName}</span>
            <span className="ml-auto flex items-center gap-2">
              {onVote && incident.status !== 'verified' && incident.status !== 'resolved' && (
                <>
                  <button
                    onClick={() => onVote('confirm')}
                    className="flex items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-0.5 font-semibold text-ok transition hover:border-ok/40"
                    title="Confirm this report"
                  >
                    <ThumbsUp size={9} /> {incident.confirms}
                  </button>
                  <button
                    onClick={() => onVote('deny')}
                    className="flex items-center gap-1 rounded-md border border-line bg-surface px-1.5 py-0.5 font-semibold text-muted transition hover:text-danger"
                    title="Mark as inaccurate"
                  >
                    <ThumbsDown size={9} /> {incident.denies}
                  </button>
                </>
              )}
              {(!onVote || incident.status === 'verified' || incident.status === 'resolved') && (
                <span className="flex items-center gap-1">
                  <CheckCircle2 size={9} /> {incident.confirms} confirmations
                </span>
              )}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function BottleneckRow({
  name,
  congestion,
  confidence,
  reason,
  rickshawOk,
}: {
  name: string;
  congestion: number;
  confidence: number;
  reason: string;
  rickshawOk?: boolean;
}) {
  const level = levelFor(congestion);
  return (
    <div className="rounded-xl border border-line bg-elevated/40 p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11.5px] font-semibold text-fg">{name}</span>
        <span className="shrink-0 text-[10px] font-semibold" style={{ color: LEVEL_COLOR[level] }}>
          {Math.round(congestion * 100)}%
        </span>
      </div>
      <div className="mt-1.5">
        <BarMeter value={congestion} color={LEVEL_COLOR[level]} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[9.5px] text-muted">
        <span className="truncate">{reason}</span>
        <span className="shrink-0">{Math.round(confidence * 100)}% conf.</span>
      </div>
      {rickshawOk === false && <div className="mt-1 text-[9px] font-semibold text-danger">Rickshaws prohibited here</div>}
    </div>
  );
}

export function QuickAction({
  icon,
  label,
  detail,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="group flex items-start gap-2.5 rounded-xl border border-line bg-elevated/40 p-2.5 text-left transition hover:border-accent/35 hover:bg-elevated"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accentSoft text-accent">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[11.5px] font-semibold text-fg">{label}</span>
        <span className="mt-0.5 block text-[9.5px] leading-snug text-muted">{detail}</span>
      </span>
    </button>
  );
}

export function PredictionLegend() {
  return (
    <div className="flex flex-wrap items-center gap-2.5 text-[9.5px] text-muted">
      {(['low', 'moderate', 'heavy', 'severe'] as const).map((level) => (
        <span key={level} className="flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: LEVEL_COLOR[level] }} />
          <span className="capitalize">{level}</span>
        </span>
      ))}
    </div>
  );
}

export { SectionTitle };
