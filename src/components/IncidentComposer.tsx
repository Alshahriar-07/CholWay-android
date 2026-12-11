import { useMemo, useRef, useState } from 'react';
import { Camera, Crosshair, MapPin, TriangleAlert, X } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Modal, Button, Badge, DataNote } from './ui';
import { INCIDENT_META } from '../lib/incidents';
import { nearestEdge } from '../lib/graph';
import { regionForPoint } from '../lib/regions';
import type { IncidentCategory } from '../lib/types';

const CATEGORIES: { id: IncidentCategory; icon: string }[] = [
  { id: 'accident', icon: '✕' },
  { id: 'closure', icon: '⛔' },
  { id: 'construction', icon: '⚠' },
  { id: 'flooding', icon: '≈' },
  { id: 'breakdown', icon: '⚙' },
  { id: 'diversion', icon: '↪' },
  { id: 'hazard', icon: '△' },
];

async function compressImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = dataUrl;
  });
  const max = 900;
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export default function IncidentComposer() {
  const {
    incidentComposerOpen,
    closeIncidentComposer,
    addIncident,
    origin,
    pendingPick,
    setPickMode,
    setView,
    regionId,
    pushToast,
    user,
    graph,
  } = useApp();
  const [category, setCategory] = useState<IncidentCategory>('accident');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const coords = pendingPick ?? { lat: origin.lat, lng: origin.lng };
  const roadName = useMemo(() => nearestEdge(graph, coords.lat, coords.lng)?.name, [graph, coords.lat, coords.lng]);

  const reset = () => {
    setDescription('');
    setImage(undefined);
    setCategory('accident');
  };

  const submit = async () => {
    if (description.trim().length < 8) {
      pushToast('warn', 'Add more detail', 'Describe what is happening in at least a short sentence.');
      return;
    }
    setBusy(true);
    const targetRegion = regionForPoint(coords.lat, coords.lng) ?? regionId;
    addIncident({
      category,
      description,
      lat: coords.lat,
      lng: coords.lng,
      regionId: targetRegion,
      reporterName: user?.name ?? 'Guest reporter',
      image,
      roadName,
    });
    setBusy(false);
    reset();
    setView('activity');
  };

  return (
    <Modal
      open={incidentComposerOpen}
      onClose={() => {
        reset();
        closeIncidentComposer();
      }}
      title="Report an incident"
      subtitle="Community reports start as pending. They appear as community-confirmed after 3 confirmations, or once an admin verifies them."
      footer={
        <div className="flex items-center justify-between gap-3">
          <DataNote>Only report what you can verify. False reports can be rejected.</DataNote>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" onClick={() => {
              closeIncidentComposer();
              reset();
            }}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={busy}>
              Submit report
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <div className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Category</div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {CATEGORIES.map((c) => {
              const meta = INCIDENT_META[c.id];
              const active = category === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active ? 'border-accent/50 bg-accentSoft' : 'border-line bg-elevated/40 hover:border-muted/30'
                  }`}
                >
                  <span className="text-[15px]" style={{ color: meta.color }}>
                    {c.icon}
                  </span>
                  <span className={`mt-1 block text-[10.5px] font-semibold ${active ? 'text-accent' : 'text-fg'}`}>
                    {meta.label}
                  </span>
                  <span className="block text-[9px] text-muted">{meta.labelBn}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Location</div>
          <div className="flex items-center gap-2.5 rounded-xl border border-line bg-elevated/50 px-3 py-2.5">
            <MapPin size={14} className="shrink-0 text-accent" />
            <div className="min-w-0 flex-1">
              <div className="text-[11.5px] font-semibold text-fg">
                {pendingPick ? 'Pinned on map' : `Current start: ${origin.name}`}
              </div>
              <div className="text-[9.5px] text-muted">
                {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)} · {roadName ?? 'unnamed segment'}
              </div>
            </div>
            <button
              onClick={() => {
                closeIncidentComposer();
                setPickMode('incident');
              }}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1.5 text-[9.5px] font-semibold text-muted transition hover:text-fg"
            >
              <Crosshair size={11} /> Pick on map
            </button>
          </div>
          {!pendingPick && (
            <p className="mt-1.5 text-[9.5px] leading-relaxed text-muted">
              For accuracy, use “Pick on map” and tap the exact spot. Until then the report is placed at your
              starting point.
            </p>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted" htmlFor="incident-desc">
            What is happening?
          </label>
          <textarea
            id="incident-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value.slice(0, 280))}
            rows={3}
            placeholder="e.g. Two bikes collided near the flyover, one lane blocked."
            className="w-full resize-none rounded-xl border border-line bg-elevated/50 px-3 py-2.5 text-[12px] text-fg outline-none placeholder:text-muted focus:border-accent/50"
          />
          <div className="mt-1 flex justify-between text-[9px] text-muted">
            <span>{description.length >= 8 ? 'Looks good' : 'Minimum 8 characters'}</span>
            <span>{description.length}/280</span>
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-muted">Photo (optional)</span>
            <Badge tone="neutral">Stored on device</Badge>
          </div>
          {image ? (
            <div className="relative overflow-hidden rounded-xl border border-line">
              <img src={image} alt="Incident attachment preview" className="max-h-44 w-full object-cover" />
              <button
                onClick={() => setImage(undefined)}
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white"
                aria-label="Remove photo"
              >
                <X size={13} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-elevated/30 py-4 text-[10.5px] font-semibold text-muted transition hover:border-accent/40 hover:text-fg"
            >
              <Camera size={14} /> Add a photo (compressed locally)
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              try {
                setImage(await compressImage(file));
              } catch {
                pushToast('warn', 'Could not read image', 'Try a different photo.');
              }
              e.target.value = '';
            }}
          />
        </div>

        <div className="flex items-start gap-2 rounded-xl border border-warn/25 bg-warn/5 px-3 py-2.5 text-[10px] leading-relaxed text-warn">
          <TriangleAlert size={12} className="mt-0.5 shrink-0" />
          This build stores reports locally in your browser. Production TRAFFICMIND AI would sync them to a
          moderated backend with rate limits and abuse checks.
        </div>
      </div>
    </Modal>
  );
}
