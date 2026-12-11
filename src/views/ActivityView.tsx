import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bookmark,
  Copy,
  ExternalLink,
  MapPin,
  Navigation2,
  Plus,
  Radio,
  Route as RouteIcon,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Badge, Button, EmptyState, SectionTitle, Avatar } from '../components/ui';
import { IncidentRow } from '../components/panels/Shared';
import { visibleIncidents } from '../lib/incidents';
import { REGION_MAP, placeCategoryLabel } from '../lib/regions';
import { formatAgo, formatDistance, formatDuration } from '../lib/geo';
import { getSessions, persistSessions, revokeSession, sessionState, tripShareUrl, remainingLabel } from '../lib/share';
import { PROFILE_LABEL } from '../lib/labels';
import type { ShareSession } from '../lib/types';

type Tab = 'reports' | 'saved' | 'routes' | 'sharing';

export default function ActivityView({ initialTab = 'reports' }: { initialTab?: Tab }) {
  const {
    incidents,
    vote,
    openIncidentComposer,
    savedPlaces,
    toggleSavePlace,
    favorites,
    removeFavoriteRoute,
    setOrigin,
    setDestination,
    setProfile,
    setView,
    user,
    pushToast,
    regionId,
  } = useApp();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [filter, setFilter] = useState<'active' | 'mine' | 'closed'>('active');
  const [sessions, setSessions] = useState<ShareSession[]>([]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (tab === 'sharing') setSessions(getSessions());
  }, [tab]);

  const list = useMemo(() => {
    if (filter === 'mine') return incidents.filter((i) => i.reporterName === (user?.name ?? '') && i.status !== 'rejected');
    if (filter === 'closed') return incidents.filter((i) => i.status === 'resolved' || i.status === 'rejected');
    return visibleIncidents(incidents);
  }, [incidents, filter, user?.name]);

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'reports', label: 'Reports', count: visibleIncidents(incidents).length },
    { id: 'saved', label: 'Saved', count: savedPlaces.length },
    { id: 'routes', label: 'Routes', count: favorites.length },
    { id: 'sharing', label: 'Sharing', count: sessions.filter((s) => sessionState(s) === 'live').length },
  ];

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent">Your account</div>
          <h1 className="mt-1 font-display text-[26px] font-semibold text-fg">Activity</h1>
          <p className="mt-1 text-[12px] text-muted">Reports, saved places, favorite routes and shared trips.</p>
        </div>
        <Button icon={<Plus size={14} />} onClick={openIncidentComposer}>
          Report
        </Button>
      </div>

      <div className="mt-5 flex gap-1 overflow-x-auto no-scrollbar rounded-xl border border-line bg-bg/60 p-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] px-3 py-2 text-[11.5px] font-semibold transition ${
              tab === t.id ? 'bg-elevated text-fg shadow-soft ring-1 ring-line' : 'text-muted hover:text-fg'
            }`}
          >
            {t.label}
            <span className="rounded-full bg-line/70 px-1.5 py-0.5 text-[9px] text-muted">{t.count}</span>
          </button>
        ))}
      </div>

      {tab === 'reports' && (
        <div className="mt-4">
          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            {(
              [
                ['active', 'Active'],
                ['mine', 'My reports'],
                ['closed', 'Resolved / rejected'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={`rounded-full border px-3 py-1 text-[10px] font-semibold transition ${
                  filter === id ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            {list.map((incident) => (
              <IncidentRow key={incident.id} incident={incident} onVote={(dir) => vote(incident.id, dir)} />
            ))}
            {!list.length && (
              <EmptyState
                icon={<Activity size={20} />}
                title={filter === 'mine' ? 'You have not reported anything yet' : 'Nothing here yet'}
                detail="Community reports keep everyone moving. Verified incidents appear on the map for all users."
                action={<Button size="sm" variant="soft" icon={<Plus size={12} />} onClick={openIncidentComposer}>Report an incident</Button>}
              />
            )}
          </div>
        </div>
      )}

      {tab === 'saved' && (
        <div className="mt-4">
          <SectionTitle>Saved places {user ? '' : '(guest)'}</SectionTitle>
          <div className="grid gap-2 sm:grid-cols-2">
            {savedPlaces.map((place) => (
              <div key={place.id} className="rounded-xl border border-line bg-elevated/40 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-[12px] font-semibold text-fg">{place.name}</div>
                    <div className="mt-0.5 text-[10px] text-muted">
                      {REGION_MAP[place.regionId].name} · {placeCategoryLabel(place.category)}
                    </div>
                    {place.address && <div className="mt-1 truncate text-[9.5px] text-muted/80">{place.address}</div>}
                  </div>
                  <MapPin size={14} className="shrink-0 text-accent/70" />
                </div>
                <div className="mt-2.5 flex gap-1.5">
                  <Button size="sm" variant="soft" icon={<Navigation2 size={11} />} onClick={() => { setDestination(place); setView('navigate'); }}>
                    Route
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Trash2 size={11} />} onClick={() => toggleSavePlace(place)}>
                    Remove
                  </Button>
                </div>
              </div>
            ))}
          </div>
          {!savedPlaces.length && (
            <EmptyState
              icon={<Bookmark size={20} />}
              title="No saved places"
              detail="Save a place from route search results or the navigation panel to find it again faster."
            />
          )}
        </div>
      )}

      {tab === 'routes' && (
        <div className="mt-4 space-y-2">
          {favorites.map((fav) => (
            <div key={fav.id} className="rounded-xl border border-line bg-elevated/40 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] font-semibold text-fg">{fav.name}</div>
                  <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted">
                    <span className="truncate">{fav.origin.name}</span>
                    <span>→</span>
                    <span className="truncate text-fg">{fav.destination.name}</span>
                  </div>
                </div>
                <Badge tone="neutral">{PROFILE_LABEL[fav.profile]}</Badge>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[9.5px] text-muted">Saved {formatAgo(fav.createdAt)} · mode {fav.mode}</span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant="soft"
                    icon={<RouteIcon size={11} />}
                    onClick={() => {
                      setOrigin(fav.origin);
                      setProfile(fav.profile);
                      setDestination(fav.destination);
                      setView('navigate');
                    }}
                  >
                    Open
                  </Button>
                  <Button size="sm" variant="ghost" icon={<Trash2 size={11} />} onClick={() => removeFavoriteRoute(fav.id)} />
                </div>
              </div>
            </div>
          ))}
          {!favorites.length && (
            <EmptyState
              icon={<RouteIcon size={20} />}
              title="No favorite routes"
              detail="Use “Save route” in the navigation panel to keep a frequent trip one tap away."
            />
          )}
        </div>
      )}

      {tab === 'sharing' && (
        <div className="mt-4 space-y-2">
          {sessions.map((session) => {
            const state = sessionState(session);
            const url = tripShareUrl(session.token);
            return (
              <div key={session.token} className="rounded-xl border border-line bg-elevated/40 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={session.sharerName} size={26} />
                    <div className="min-w-0">
                      <div className="truncate text-[12px] font-semibold text-fg">{session.sharerName}</div>
                      <div className="truncate text-[9.5px] text-muted">
                        {session.origin.name} → {session.destination.name}
                      </div>
                    </div>
                  </div>
                  <Badge tone={state === 'live' ? 'ok' : state === 'revoked' ? 'danger' : 'warn'} dot>
                    {state}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[9.5px] text-muted">
                  <span>{Math.round(session.progress * 100)}% progress</span>
                  <span>· {formatDistance(session.distance)}</span>
                  <span>· {formatDuration(session.duration)}</span>
                  <span>· {remainingLabel(session)}</span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={<Copy size={11} />}
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(url);
                        pushToast('ok', 'Trip link copied');
                      } catch {
                        pushToast('warn', 'Copy failed', 'Open sharing from the map panel to view the QR.');
                      }
                    }}
                  >
                    Copy link
                  </Button>
                  <a
                    href={`#/trip/${session.token}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[11px] font-semibold text-fg transition hover:border-accent/40"
                  >
                    <ExternalLink size={11} /> Open view
                  </a>
                  {state === 'live' && (
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<Trash2 size={11} />}
                      onClick={() => {
                        revokeSession(session.token);
                        const next = getSessions();
                        persistSessions(next);
                        setSessions(next);
                        pushToast('info', 'Sharing revoked');
                      }}
                    >
                      Revoke
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
          {!sessions.length && (
            <EmptyState
              icon={<Radio size={20} />}
              title="No sharing sessions"
              detail="Start live sharing from the route panel after explicit consent. Sessions expire automatically."
              action={<Button size="sm" variant="soft" icon={<Share2 size={12} />} onClick={() => setView('navigate')}>Plan a route</Button>}
            />
          )}
          <div className="flex items-start gap-2 rounded-xl border border-line bg-surface/50 p-3 text-[10px] leading-relaxed text-muted">
            <Users size={12} className="mt-0.5 shrink-0 text-accent" />
            Sharing sessions live on this device in this demo. Revocation is immediate locally; a production
            deployment would enforce it on a server with authenticated sharing tokens.
          </div>
        </div>
      )}

      <div className="mt-6 flex items-center gap-2 text-[9.5px] text-muted">
        <span className="h-1 w-1 rounded-full bg-accent" /> Region context: {REGION_MAP[regionId].name} · data stays on this device.
      </div>
    </div>
  );
}
