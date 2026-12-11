import { useState } from 'react';
import { Check, CloudOff, Database, Download, RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Modal, Button, Badge, BarMeter, DataNote } from './ui';
import { REGIONS } from '../lib/regions';
import { formatAgo } from '../lib/geo';

export function OfflineManager() {
  const { offlineRegions, downloading, downloadRegion, removeRegion, online, pushToast } = useApp();
  const [removing, setRemoving] = useState<string | null>(null);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-line bg-elevated/50 px-3 py-2.5">
        <span className="flex items-center gap-2 text-[11px] font-semibold text-fg">
          {online ? <Wifi size={13} className="text-ok" /> : <WifiOff size={13} className="text-warn" />}
          {online ? 'Online — downloads enabled' : 'Offline — you can still use saved regions'}
        </span>
        <Badge tone={online ? 'ok' : 'warn'} dot>
          {online ? 'Connected' : 'No connection'}
        </Badge>
      </div>

      <div className="space-y-2.5">
        {REGIONS.map((region) => {
          const record = offlineRegions.find((r) => r.regionId === region.id);
          const progress = downloading[region.id];
          const isDownloading = progress != null;
          return (
            <div key={region.id} className="rounded-xl border border-line bg-elevated/40 p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-fg">{region.name}</span>
                    <span className="text-[10px] text-muted">{region.nameBn}</span>
                    {record && (
                      <Badge tone="ok">
                        <Check size={9} /> Saved
                      </Badge>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] text-muted">
                    {region.gridLabel} · {record ? `${record.nodes} nodes · ${record.edges} edges · ${record.places} places` : 'Not downloaded'}
                  </div>
                  {record && (
                    <div className="mt-1 text-[9px] text-muted/80">
                      {(record.bytes / 1024).toFixed(0)} KB · saved {formatAgo(record.savedAt)}
                    </div>
                  )}
                </div>
                {record ? (
                  <div className="flex shrink-0 gap-1.5">
                    <button
                      onClick={async () => {
                        setRemoving(region.id);
                        await removeRegion(region.id);
                        setRemoving(null);
                      }}
                      disabled={removing === region.id}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:border-danger/40 hover:text-danger"
                      title="Remove offline data"
                    >
                      <Trash2 size={13} />
                    </button>
                    <button
                      onClick={() => downloadRegion(region.id)}
                      disabled={isDownloading}
                      className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:text-fg"
                      title="Re-download / refresh"
                    >
                      <RefreshCw size={13} className={isDownloading ? 'animate-spin' : ''} />
                    </button>
                  </div>
                ) : (
                  <Button
                    size="sm"
                    variant={isDownloading ? 'secondary' : 'soft'}
                    icon={<Download size={12} />}
                    disabled={isDownloading || !online}
                    onClick={() => downloadRegion(region.id)}
                    className="shrink-0"
                  >
                    {isDownloading ? `${progress}%` : 'Download'}
                  </Button>
                )}
              </div>
              {isDownloading && (
                <div className="mt-2.5">
                  <BarMeter value={(progress ?? 0) / 100} color="var(--accent)" />
                  <div className="mt-1 text-[9px] text-muted">Saving road graph and places to IndexedDB…</div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 space-y-2 rounded-xl border border-line bg-surface/50 p-3.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-fg">
          <CloudOff size={13} className="text-accent" /> How offline mode works here
        </div>
        <ul className="space-y-1.5 text-[10.5px] leading-relaxed text-muted">
          <li>• Routing runs on-device over the stored road graph — no API call needed.</li>
          <li>• Place search uses the downloaded place index and bundled regional dataset.</li>
          <li>• Predicted traffic is simulated locally with the same model, timestamped on screen.</li>
          <li>• Previously viewed base-map tiles are served from the service-worker cache.</li>
          <li>• Incidents and reports queue locally and stay available in Activity.</li>
          <li>• Everything syncs automatically when the connection returns.</li>
        </ul>
        <button
          onClick={() => {
            navigator.storage?.persist?.().then((ok) =>
              pushToast(ok ? 'ok' : 'warn', ok ? 'Storage persisted' : 'Persistence not granted', ok ? 'Your offline regions are protected from eviction.' : 'The browser may evict cached data under pressure.'),
            );
          }}
          className="text-[10px] font-semibold text-accent hover:underline"
        >
          Request persistent storage →
        </button>
      </div>
    </div>
  );
}

export default function OfflineModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { offlineRegions } = useApp();
  const totalBytes = offlineRegions.reduce((s, r) => s + r.bytes, 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      wide
      title="Offline maps & navigation"
      subtitle="Store a region’s road graph and place index in IndexedDB. Routing, search and instructions keep working with no connection."
      footer={
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <DataNote>
            This build ships a demo-scale local graph. Base-map tiles are cached as you browse, not bulk-downloaded.
          </DataNote>
          <div className="flex items-center gap-2 text-[10px] text-muted">
            <Database size={11} />
            {offlineRegions.length} saved · {(totalBytes / 1024).toFixed(0)} KB
          </div>
        </div>
      }
    >
      <OfflineManager />
    </Modal>
  );
}
