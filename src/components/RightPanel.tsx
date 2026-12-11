import { useRef, type TouchEvent } from 'react';
import OverviewPanel from './panels/OverviewPanel';
import RouteWorkbench from './RouteWorkbench';
import RickshawPanel from './panels/RickshawPanel';
import { useApp } from '../state/AppProvider';
import { Badge } from './ui';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { MODEL_VERSION } from '../lib/traffic';

export function PanelContent({ onOpenOffline, inSheet = false }: { onOpenOffline: () => void; inSheet?: boolean }) {
  const { view } = useApp();
  if (view === 'map' || view === 'traffic') return <OverviewPanel onOpenOffline={onOpenOffline} />;
  if (view === 'rickshaw') return <RickshawPanel />;
  return (
    <div className={inSheet ? '' : 'space-y-3'}>
      {!inSheet && (
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">Smart navigation</div>
            <h2 className="mt-0.5 font-display text-[19px] font-semibold text-fg">Plan your route</h2>
          </div>
          <Badge tone="accent">{MODEL_VERSION}</Badge>
        </div>
      )}
      <RouteWorkbench />
    </div>
  );
}

export default function RightPanel({ onOpenOffline }: { onOpenOffline: () => void }) {
  const { view, sheet, setSheet, destination, region } = useApp();
  const touchStart = useRef<number | null>(null);

  const handleTouchStart = (e: TouchEvent) => {
    touchStart.current = e.touches[0]?.clientY ?? null;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStart.current == null) return;
    const delta = (e.changedTouches[0]?.clientY ?? touchStart.current) - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) < 28) return;
    if (delta < 0) setSheet(sheet === 'peek' ? 'half' : 'full');
    else setSheet(sheet === 'full' ? 'half' : 'peek');
  };

  const titles: Record<string, string> = { map: 'Traffic intelligence', traffic: 'Live traffic', navigate: 'Plan your route', rickshaw: 'Rickshaw navigation' };
  const subtitles: Record<string, string> = {
    map: `${region.name} · predictions & live reports`,
    traffic: `${region.name} · congestion, speed & incidents`,
    navigate: destination ? `Heading to ${destination.name}` : 'Choose a destination',
    rickshaw: 'Restricted-road aware three-wheeler routing',
  };

  return (
    <>
      {/* Desktop */}
      <aside className="hidden w-[372px] shrink-0 flex-col border-l border-line bg-surface/80 md:flex">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
          <div>
            <div className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-accent">{titles[view]}</div>
            <div className="mt-0.5 truncate text-[11px] text-muted">{subtitles[view]}</div>
          </div>
          <Badge tone="neutral" dot>
            Simulated
          </Badge>
        </div>
        <div className="scroll-thin flex-1 overflow-y-auto px-4 py-4">
          <PanelContent onOpenOffline={onOpenOffline} />
          <div className="h-6" />
        </div>
      </aside>

      {/* Mobile bottom sheet */}
      <div
        className="sheet-transition fixed inset-x-0 z-40 flex flex-col overflow-hidden rounded-t-[22px] border-t border-line bg-surface shadow-[0_-18px_50px_-20px_rgb(0_0_0/0.6)] md:hidden"
        style={{
          bottom: 62,
          height:
            sheet === 'peek'
              ? '138px'
              : sheet === 'full'
                ? 'calc(100dvh - 62px)'
                : '58dvh',
        }}
      >
        <button
          onClick={() => setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'half')}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className="flex shrink-0 flex-col items-center gap-1 pb-1 pt-2"
          aria-label="Expand panel"
        >
          <span className="h-1 w-9 rounded-full bg-line" />
          <span className="flex w-full items-center justify-between px-4 pt-0.5">
            <span className="font-display text-[13px] font-semibold text-fg">
              {titles[view]} <span className="ml-1 text-[10px] font-normal text-muted">{subtitles[view]}</span>
            </span>
            {sheet === 'full' ? <ChevronDown size={14} className="text-muted" /> : <ChevronUp size={14} className="text-muted" />}
          </span>
        </button>
        <div className={`scroll-thin flex-1 overflow-y-auto px-4 pb-6 ${sheet === 'peek' ? 'pointer-events-none opacity-40' : ''}`}>
          <div className="pt-1">
            <PanelContent onOpenOffline={onOpenOffline} inSheet={view !== 'navigate'} />
          </div>
        </div>
      </div>
    </>
  );
}
