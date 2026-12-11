import { Activity, Crosshair, Download, Minus, Plus, TriangleAlert } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { getMapInstance } from '../lib/mapRegistry';
import { Spinner } from './ui';

export default function MapControls({ onOpenOffline }: { onOpenOffline: () => void }) {
  const { locateMe, locating, trafficOn, setTrafficOn, incidentsOn, setIncidentsOn, online, offlineRegions } = useApp();

  const btn =
    'grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface/90 text-muted shadow-float backdrop-blur transition hover:text-fg active:scale-95';
  const active = 'bg-accentSoft text-accent border-accent/35';

  return (
    <div className="pointer-events-auto absolute right-3 top-[74px] z-20 flex flex-col gap-1.5 md:right-4 md:top-[84px]">
      <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface/90 shadow-float backdrop-blur">
        <button
          onClick={() => getMapInstance()?.zoomIn()}
          className="grid h-10 w-10 place-items-center text-muted transition hover:bg-elevated hover:text-fg"
          title="Zoom in"
          aria-label="Zoom in"
        >
          <Plus size={16} />
        </button>
        <div className="mx-auto h-px w-6 bg-line" />
        <button
          onClick={() => getMapInstance()?.zoomOut()}
          className="grid h-10 w-10 place-items-center text-muted transition hover:bg-elevated hover:text-fg"
          title="Zoom out"
          aria-label="Zoom out"
        >
          <Minus size={16} />
        </button>
      </div>

      <button
        onClick={locateMe}
        disabled={locating}
        className={btn}
        title="Use my location (GPS)"
        aria-label="Use my location"
      >
        {locating ? <Spinner size={15} /> : <Crosshair size={16} />}
      </button>

      <button
        onClick={() => setTrafficOn(!trafficOn)}
        className={`${btn} ${trafficOn ? active : ''}`}
        title={trafficOn ? 'Hide predicted traffic' : 'Show predicted traffic'}
        aria-pressed={trafficOn}
      >
        <Activity size={16} />
      </button>

      <button
        onClick={() => setIncidentsOn(!incidentsOn)}
        className={`${btn} ${incidentsOn ? active : ''}`}
        title="Toggle incidents"
        aria-pressed={incidentsOn}
      >
        <TriangleAlert size={16} />
      </button>

      <button
        onClick={onOpenOffline}
        className={`${btn} relative`}
        title="Offline maps"
        aria-label="Offline maps"
      >
        <Download size={16} />
        {offlineRegions.length > 0 && (
          <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-ok" />
        )}
      </button>

      <div
        className={`grid h-7 w-10 place-items-center rounded-lg border text-[8.5px] font-bold uppercase tracking-wide ${
          online ? 'border-ok/30 bg-ok/10 text-ok' : 'border-warn/30 bg-warn/10 text-warn'
        }`}
        title={online ? 'Network available' : 'Offline — local graph'}
      >
        {online ? 'Live' : 'Off'}
      </div>
    </div>
  );
}
