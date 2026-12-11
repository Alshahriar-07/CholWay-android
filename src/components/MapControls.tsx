import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  Compass,
  Crosshair,
  Download,
  Expand,
  Layers,
  Minimize2,
  Minus,
  Plus,
  Route,
  TriangleAlert,
} from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { getMapInstance } from '../lib/mapRegistry';
import { Badge, Spinner } from './ui';

export default function MapControls({ onOpenOffline }: { onOpenOffline: () => void }) {
  const {
    locateMe,
    locating,
    trafficOn,
    setTrafficOn,
    incidentsOn,
    setIncidentsOn,
    routeVisible,
    setRouteVisible,
    mapStyle,
    setMapStyle,
    online,
    offlineRegions,
    selectedRoute,
  } = useApp();

  const [layersOpen, setLayersOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const btn =
    'grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface/90 text-muted shadow-float backdrop-blur transition hover:text-fg active:scale-95';
  const active = 'bg-accentSoft text-accent border-accent/35';

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* fullscreen can be blocked by the browser */
    }
  };

  const resetNorth = () => {
    getMapInstance()?.easeTo({ bearing: 0, pitch: 0, duration: 450 });
  };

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
        onClick={resetNorth}
        className={btn}
        title="Reset compass to north"
        aria-label="Reset compass"
      >
        <Compass size={16} />
      </button>

      <button
        onClick={locateMe}
        disabled={locating}
        className={btn}
        title="Use my location (GPS)"
        aria-label="Use my location"
      >
        {locating ? <Spinner size={15} /> : <Crosshair size={16} />}
      </button>

      <div className="relative">
        <button
          onClick={() => setLayersOpen((v) => !v)}
          className={`${btn} ${layersOpen ? active : ''}`}
          title="Map layers & style"
          aria-label="Map layers and style"
          aria-expanded={layersOpen}
        >
          <Layers size={16} />
        </button>

        {layersOpen && (
          <div className="absolute right-[46px] top-0 w-[218px] rounded-xl border border-line bg-surface/95 p-3 shadow-float backdrop-blur animate-fade-up">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted">Layers</span>
              <Badge tone="neutral">Simulated</Badge>
            </div>
            <div className="space-y-1">
              <LayerRow
                label="Predicted traffic"
                checked={trafficOn}
                onChange={() => setTrafficOn(!trafficOn)}
                icon={<Activity size={12} />}
              />
              <LayerRow
                label="Incidents"
                checked={incidentsOn}
                onChange={() => setIncidentsOn(!incidentsOn)}
                icon={<TriangleAlert size={12} />}
              />
              <LayerRow
                label="Selected route"
                checked={routeVisible}
                onChange={() => setRouteVisible(!routeVisible)}
                icon={<Route size={12} />}
                disabled={!selectedRoute?.available}
              />
            </div>
            <div className="mt-3 border-t border-line pt-2.5">
              <div className="mb-1.5 text-[9.5px] font-bold uppercase tracking-[0.12em] text-muted">Map style</div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => setMapStyle('standard')}
                  className={`rounded-lg border py-1.5 text-[10px] font-semibold transition ${
                    mapStyle === 'standard' ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                  }`}
                >
                  Standard
                </button>
                <button
                  onClick={() => setMapStyle('minimal')}
                  className={`rounded-lg border py-1.5 text-[10px] font-semibold transition ${
                    mapStyle === 'minimal' ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                  }`}
                >
                  Minimal
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <button
        onClick={toggleFullscreen}
        className={btn}
        title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
      >
        {fullscreen ? <Minimize2 size={16} /> : <Expand size={16} />}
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

function LayerRow({
  label,
  checked,
  onChange,
  icon,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: () => void;
  icon: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onChange}
      disabled={disabled}
      role="switch"
      aria-checked={checked}
      className="flex w-full items-center justify-between gap-2 rounded-lg px-1.5 py-1.5 text-left transition hover:bg-elevated disabled:opacity-40"
    >
      <span className="flex items-center gap-1.5 text-[10.5px] font-semibold text-fg">
        {icon}
        {label}
      </span>
      <span
        className={`relative h-[16px] w-[28px] shrink-0 rounded-full transition-colors ${
          checked ? 'bg-accent' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-[2px] h-3 w-3 rounded-full bg-white transition-all ${
            checked ? 'left-[13px]' : 'left-[2px]'
          }`}
        />
      </span>
    </button>
  );
}
