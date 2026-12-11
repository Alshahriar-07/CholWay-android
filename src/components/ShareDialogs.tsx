import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Link2, Lock, QrCode, Radio, Share2, ShieldOff, Square, Users } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Modal, Button, Badge, Toggle, BarMeter, DataNote } from './ui';
import { makeQrDataUrl, routeShareUrl, tripShareUrl, remainingLabel, sessionState } from '../lib/share';
import { formatDistance, formatDuration, formatClock } from '../lib/geo';
import { PROFILE_LABEL } from '../lib/labels';

function useQr(url: string): string | null {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    setQr(null);
    if (!url) return;
    makeQrDataUrl(url)
      .then((data) => {
        if (!cancelled) setQr(data);
      })
      .catch(() => setQr(null));
    return () => {
      cancelled = true;
    };
  }, [url]);
  return qr;
}

function CopyRow({ url }: { url: string }) {
  const { pushToast } = useApp();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      pushToast('ok', 'Link copied');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      pushToast('warn', 'Copy failed', 'Select the link and copy it manually.');
    }
  };
  return (
    <div className="flex items-center gap-2 rounded-xl border border-line bg-bg/60 px-3 py-2">
      <Link2 size={13} className="shrink-0 text-muted" />
      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted">{url}</span>
      <button
        onClick={copy}
        className="flex shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 text-[9.5px] font-semibold text-fg transition hover:border-accent/40"
      >
        {copied ? <Check size={10} className="text-ok" /> : <Copy size={10} />}
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}

function QrBlock({ qr, url }: { qr: string | null; url: string }) {
  const { pushToast } = useApp();
  const [show, setShow] = useState(false);
  return (
    <div className="rounded-xl border border-line bg-surface/60 p-3">
      <button onClick={() => setShow(!show)} className="flex w-full items-center justify-between text-[10.5px] font-semibold text-muted">
        <span className="flex items-center gap-1.5">
          <QrCode size={12} /> {show ? 'Hide QR code' : 'Show QR code'}
        </span>
        <span className="text-[9px] text-muted/70">scannable on another device</span>
      </button>
      {show && (
        <div className="mt-3 flex flex-col items-center gap-2">
          {qr ? (
            <img src={qr} alt="QR code for shared link" className="w-[180px] rounded-lg bg-white p-2" />
          ) : (
            <div className="grid h-[180px] w-[180px] place-items-center rounded-lg border border-line text-[10px] text-muted">
              Generating QR…
            </div>
          )}
          <button
            onClick={async () => {
              if (!navigator.share) {
                pushToast('warn', 'Native share unavailable', 'Use Copy link instead.');
                return;
              }
              try {
                await navigator.share({ title: 'TRAFFICMIND AI route', url });
              } catch {
                /* user dismissed */
              }
            }}
            className="flex items-center gap-1.5 text-[10px] font-semibold text-accent hover:underline"
          >
            <Share2 size={11} /> Share via device
          </button>
        </div>
      )}
    </div>
  );
}

export default function ShareDialogs() {
  const {
    shareDialog,
    setShareDialog,
    selectedRoute,
    origin,
    destination,
    profile,
    liveSession,
    startLiveShare,
    revokeLiveShare,
    user,
    drive,
    pushToast,
  } = useApp();

  const [consent, setConsent] = useState(false);
  const [expiry, setExpiry] = useState(30);
  const [sharerName, setSharerName] = useState(user?.name ?? 'TRAFFICMIND AI user');

  const routePayload = useMemo(() => {
    if (!selectedRoute?.available || !destination) return null;
    return {
      v: 1 as const,
      t: 'route' as const,
      name: destination.name,
      from: origin,
      to: destination,
      profile,
      mode: selectedRoute.mode,
      distance: selectedRoute.distance,
      duration: selectedRoute.duration,
      createdAt: Date.now(),
    };
  }, [selectedRoute, destination, origin, profile]);

  const routeUrl = routePayload ? routeShareUrl(routePayload) : '';
  const routeQr = useQr(shareDialog === 'route' ? routeUrl : '');
  const tripUrl = liveSession ? tripShareUrl(liveSession.token) : '';
  const tripQr = useQr(shareDialog === 'live' ? tripUrl : '');

  const startSharing = () => {
    if (!consent) {
      pushToast('warn', 'Consent required', 'Live location is never shared without your explicit consent.');
      return;
    }
    startLiveShare(expiry, sharerName.trim() || 'TRAFFICMIND AI user');
  };

  const state = liveSession ? sessionState(liveSession) : null;

  return (
    <>
      <Modal
        open={shareDialog === 'route'}
        onClose={() => setShareDialog(null)}
        title="Share this route"
        subtitle="A snapshot of the route and current estimate. No live location is included."
        footer={
          <div className="flex items-center justify-between gap-3">
            <DataNote>Estimates are from the simulated traffic model at share time.</DataNote>
            <Button variant="ghost" size="sm" onClick={() => setShareDialog(null)}>
              Close
            </Button>
          </div>
        }
      >
        {!routePayload ? (
          <div className="py-8 text-center text-[12px] text-muted">
            Choose a destination and an available route before sharing.
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-line bg-elevated/50 p-3">
              <div className="flex items-center gap-2 text-[12px] font-semibold text-fg">
                <span className="h-2 w-2 rounded-full bg-ok" /> {origin.name}
                <span className="text-muted">→</span>
                <span className="truncate">{destination?.name}</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="accent">{routePayload.mode}</Badge>
                <Badge tone="neutral">{PROFILE_LABEL[profile]}</Badge>
                <Badge tone="info">{formatDistance(routePayload.distance)}</Badge>
                <Badge tone="ok">{formatDuration(routePayload.duration)}</Badge>
              </div>
              <div className="mt-2 text-[9.5px] text-muted">
                Snapshot created {formatClock(routePayload.createdAt)} · link opens a route preview
              </div>
            </div>

            <CopyRow url={routeUrl} />
            <QrBlock qr={routeQr} url={routeUrl} />

            <div className="rounded-xl border border-line bg-surface/50 p-3 text-[10px] leading-relaxed text-muted">
              Anyone with this link can see the route snapshot. It does not reveal your device location
              or update while you move. For live trip sharing, use “Live share” instead.
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={shareDialog === 'live'}
        onClose={() => setShareDialog(null)}
        title="Live trip sharing"
        subtitle="Share trip progress only with explicit consent. Revoke at any time."
        footer={
          <div className="flex items-center justify-between gap-3">
            <DataNote>This demo stores the sharing session on this device. Cross-device tracking needs a sync backend.</DataNote>
            <Button variant="ghost" size="sm" onClick={() => setShareDialog(null)}>
              Close
            </Button>
          </div>
        }
      >
        {!liveSession ? (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-accent/25 bg-accentSoft p-3 text-[10.5px] leading-relaxed text-accent">
              <div className="flex items-center gap-1.5 font-bold">
                <Lock size={12} /> Consent is required
              </div>
              <p className="mt-1 text-accent/85">
                Live sharing exposes your trip progress to anyone with the link until it expires or you
                revoke it. You can stop sharing instantly.
              </p>
            </div>
            <Toggle
              checked={consent}
              onChange={setConsent}
              label="I consent to sharing this trip"
              description="Only the route origin/destination and progress are shared — never raw device identifiers."
            />
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Sharer name</div>
              <input
                value={sharerName}
                onChange={(e) => setSharerName(e.target.value.slice(0, 40))}
                className="w-full rounded-xl border border-line bg-elevated/50 px-3 py-2 text-[11.5px] text-fg outline-none focus:border-accent/50"
                placeholder="Name shown to viewers"
              />
            </div>
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">Link expires in</div>
              <div className="grid grid-cols-4 gap-1.5">
                {[15, 30, 60, 120].map((min) => (
                  <button
                    key={min}
                    onClick={() => setExpiry(min)}
                    className={`rounded-lg border py-2 text-[11px] font-semibold transition ${
                      expiry === min ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line bg-elevated/40 text-muted'
                    }`}
                  >
                    {min}m
                  </button>
                ))}
              </div>
            </div>
            <Button
              className="w-full"
              icon={<Radio size={14} />}
              onClick={startSharing}
              disabled={!selectedRoute?.available || !destination}
            >
              Start live sharing
            </Button>
            {(!selectedRoute?.available || !destination) && (
              <p className="text-center text-[9.5px] text-muted">Select a destination and route first.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="rounded-xl border border-line bg-elevated/50 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[12px] font-semibold text-fg">
                  <Users size={13} className="text-accent" /> {liveSession.sharerName}'s trip
                </div>
                <Badge tone={state === 'live' ? 'ok' : state === 'revoked' ? 'danger' : 'warn'} dot>
                  {state === 'live' ? 'Live' : state === 'revoked' ? 'Revoked' : 'Expired'}
                </Badge>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[10.5px] text-muted">
                <span className="truncate">{liveSession.origin.name}</span>
                <Square size={7} className="shrink-0 rotate-45" />
                <span className="truncate text-fg">{liveSession.destination.name}</span>
              </div>
              <div className="mt-2.5">
                <div className="mb-1 flex justify-between text-[9.5px] text-muted">
                  <span>Trip progress</span>
                  <span className="font-semibold text-fg">{Math.round(liveSession.progress * 100)}%</span>
                </div>
                <BarMeter value={liveSession.progress} color="var(--accent)" />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="neutral">Expires in {remainingLabel(liveSession)}</Badge>
                <Badge tone="neutral">{formatDistance(liveSession.distance)}</Badge>
                <Badge tone="neutral">{drive?.active ? 'Updating while driving' : 'Idle — start a demo drive to update'}</Badge>
              </div>
            </div>

            {state === 'live' ? (
              <>
                <CopyRow url={tripUrl} />
                <QrBlock qr={tripQr} url={tripUrl} />
                <Button variant="danger" className="w-full" icon={<ShieldOff size={13} />} onClick={revokeLiveShare}>
                  Revoke live sharing
                </Button>
              </>
            ) : (
              <div className="rounded-xl border border-line bg-surface/60 p-3 text-[10.5px] leading-relaxed text-muted">
                This sharing session is {state}. The link no longer reveals trip progress. Start a new
                session if you want to share again.
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
