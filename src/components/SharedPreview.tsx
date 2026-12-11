import { MapPin, Radio, Route as RouteIcon, ShieldOff, Users } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Badge, BarMeter, Button, DataNote, Modal } from './ui';
import { getSession, remainingLabel, sessionState } from '../lib/share';
import { formatClock, formatDistance, formatDuration } from '../lib/geo';
import { PROFILE_LABEL } from '../lib/labels';

export default function SharedPreview() {
  const { shared, closeShared } = useApp();
  if (!shared) return null;

  if (shared.kind === 'route') {
    const payload = shared.payload;
    return (
      <Modal
        open
        onClose={closeShared}
        title="Shared route"
        subtitle={`${payload.from.name} → ${payload.to.name}`}
        footer={
          <div className="flex items-center justify-between gap-3">
            <DataNote>Snapshot created {formatClock(payload.createdAt)} · estimates from the simulated model.</DataNote>
            <Button variant="ghost" size="sm" onClick={closeShared}>
              Close
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-elevated/50 p-3">
            <div className="flex items-center gap-2 text-[12px] font-semibold text-fg">
              <span className="h-2 w-2 rounded-full bg-ok" />
              <span className="truncate">{payload.from.name}</span>
              <span className="text-muted">→</span>
              <MapPin size={12} className="shrink-0 text-accent" />
              <span className="truncate">{payload.to.name}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="accent">{PROFILE_LABEL[payload.profile]}</Badge>
              <Badge tone="info">{payload.mode}</Badge>
              <Badge tone="neutral">{formatDistance(payload.distance)}</Badge>
              <Badge tone="ok">{formatDuration(payload.duration)}</Badge>
            </div>
          </div>
          <DataNote>
            This link contains a route snapshot only. It does not reveal live device location or update as
            the sharer moves.
          </DataNote>
        </div>
      </Modal>
    );
  }

  const session = getSession(shared.token);
  const state = session ? sessionState(session) : null;

  return (
    <Modal
      open
      onClose={closeShared}
      title="Shared trip"
      subtitle="Live trip progress shared with explicit consent."
      footer={
        <div className="flex items-center justify-between gap-3">
          <DataNote>Sessions are stored on the sharer’s device in this demo build.</DataNote>
          <Button variant="ghost" size="sm" onClick={closeShared}>
            Close
          </Button>
        </div>
      }
    >
      {!session ? (
        <div className="py-8 text-center text-[12px] text-muted">
          This trip link is invalid or is not available on this device.
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-xl border border-line bg-elevated/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-fg">
                <Users size={13} className="text-accent" /> {session.sharerName}'s trip
              </div>
              <Badge tone={state === 'live' ? 'ok' : state === 'revoked' ? 'danger' : 'warn'} dot>
                {state === 'live' ? 'Live' : state === 'revoked' ? 'Revoked' : 'Expired'}
              </Badge>
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted">
              <RouteIcon size={11} className="shrink-0" />
              <span className="truncate">{session.origin.name}</span>
              <span>→</span>
              <span className="truncate text-fg">{session.destination.name}</span>
            </div>
            <div className="mt-2.5">
              <div className="mb-1 flex justify-between text-[9.5px] text-muted">
                <span>Trip progress</span>
                <span className="font-semibold text-fg">{Math.round(session.progress * 100)}%</span>
              </div>
              <BarMeter value={session.progress} color="var(--accent)" />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <Badge tone="neutral">{formatDistance(session.distance)}</Badge>
              <Badge tone="neutral">{formatDuration(session.duration)}</Badge>
              {state === 'live' && <Badge tone="neutral">Expires in {remainingLabel(session)}</Badge>}
            </div>
          </div>
          {state === 'live' ? (
            <div className="flex items-center gap-1.5 text-[10.5px] text-muted">
              <Radio size={12} className="text-ok" /> Progress updates while the sharer is driving.
            </div>
          ) : (
            <div className="flex items-start gap-2 rounded-xl border border-line bg-surface/60 p-3 text-[10.5px] leading-relaxed text-muted">
              <ShieldOff size={13} className="mt-0.5 shrink-0" />
              This sharing session is {state}. The link no longer reveals trip progress.
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
