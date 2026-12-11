import { ArrowLeft, Database, HardDrive, WifiOff } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { OfflineManager } from '../components/OfflineModal';
import { Badge, StatCard } from '../components/ui';

export default function OfflineView() {
  const { offlineRegions, online, setView } = useApp();
  const totalBytes = offlineRegions.reduce((s, r) => s + r.bytes, 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <button
            onClick={() => setView('map')}
            className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold text-muted transition hover:text-fg"
          >
            <ArrowLeft size={12} /> Back to map
          </button>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent">On-device data</div>
          <h1 className="mt-1 font-display text-[26px] font-semibold text-fg">Offline maps</h1>
          <p className="mt-1 max-w-xl text-[12px] leading-relaxed text-muted">
            Download a region’s road graph and place index for routing, search and navigation without a
            connection. Live traffic and weather need the network.
          </p>
        </div>
        <Badge tone={online ? 'ok' : 'warn'} dot>
          {online ? 'Online' : 'Offline'}
        </Badge>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <StatCard
          label="Saved regions"
          value={offlineRegions.length}
          tone={offlineRegions.length ? 'ok' : 'neutral'}
          icon={<Database size={13} />}
        />
        <StatCard
          label="Storage used"
          value={(totalBytes / 1024).toFixed(0)}
          unit="KB"
          icon={<HardDrive size={13} />}
        />
        <StatCard
          label="Network"
          value={online ? 'Live' : 'Off'}
          tone={online ? 'ok' : 'warn'}
          icon={<WifiOff size={13} />}
          hint={online ? 'Downloads enabled' : 'Saved regions still work'}
        />
      </div>

      <div className="mt-4">
        <OfflineManager />
      </div>
    </div>
  );
}
