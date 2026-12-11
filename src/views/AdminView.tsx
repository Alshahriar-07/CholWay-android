import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckCircle2,
  ChevronRight,
  Gauge,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { getAccounts, publicUser } from '../lib/auth';
import { REGIONS } from '../lib/regions';
import { Avatar, Badge, Button, DataNote, EmptyState, SectionTitle, StatCard, Toggle } from '../components/ui';
import { INCIDENT_META, STATUS_META } from '../lib/incidents';
import { formatAgo } from '../lib/geo';
import { isSupabaseEnabled } from '../lib/supabase';
import { averageCongestion, MODEL_SOURCE, MODEL_VERSION, predictAll, regionCongestionNow, unusualPatterns } from '../lib/traffic';

type Tab = 'users' | 'incidents' | 'monitoring';

export default function AdminView() {
  const { user, accountTick, adminAction, incidents, moderate, setView, graph, now, horizon, regionId, setRegion } = useApp();
  const [tab, setTab] = useState<Tab>('users');

  const accounts = useMemo(() => getAccounts().map(publicUser), [accountTick]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col items-center px-4 py-20 text-center">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-danger/10 text-danger">
          <ShieldAlert size={24} />
        </div>
        <h1 className="mt-3 font-display text-[22px] font-semibold text-fg">Admin access only</h1>
        <p className="mt-1 text-[12px] leading-relaxed text-muted">
          Sign in with an administrator account to manage users, moderate incidents and inspect traffic data.
        </p>
        <Button className="mt-4" onClick={() => setView('profile')}>
          Go to sign in
        </Button>
        <p className="mt-3 text-[10px] text-muted">Demo admin: admin@trafficmind.app · admin1234</p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent">Operations</div>
          <h1 className="mt-1 flex items-center gap-2 font-display text-[26px] font-semibold text-fg">
            Admin dashboard <ShieldCheck size={18} className="text-accent" />
          </h1>
          <p className="mt-1 text-[12px] text-muted">User management, incident moderation and model monitoring.</p>
        </div>
        <Badge tone="accent" dot>
          Local admin · {user.name}
        </Badge>
      </div>

      <div className="mt-5 flex gap-1 rounded-xl border border-line bg-bg/60 p-0.5">
        {([
          ['users', 'Users', <Users size={12} key="u" />],
          ['incidents', 'Incidents', <ShieldAlert size={12} key="i" />],
          ['monitoring', 'Monitoring', <Activity size={12} key="m" />],
        ] as const).map(([id, label, icon]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-[9px] py-2 text-[11.5px] font-semibold transition ${
              tab === id ? 'bg-elevated text-fg shadow-soft ring-1 ring-line' : 'text-muted hover:text-fg'
            }`}
          >
            {icon}
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="mt-4">
          <div className="mb-3 grid grid-cols-3 gap-2">
            <StatCard label="Accounts" value={accounts.length} icon={<Users size={13} />} />
            <StatCard label="Active" value={accounts.filter((a) => a.active).length} tone="ok" />
            <StatCard label="Admin / driver" value={`${accounts.filter((a) => a.role === 'admin').length} / ${accounts.filter((a) => a.role === 'driver').length}`} />
          </div>
          <div className="space-y-2">
            {accounts.map((account) => (
              <div key={account.id} className="rounded-xl border border-line bg-elevated/40 p-3.5">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={account.name} size={34} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[12.5px] font-semibold text-fg">{account.name}</span>
                      {account.id === user.id && <Badge tone="accent">You</Badge>}
                      {!account.active && <Badge tone="danger">Deactivated</Badge>}
                    </div>
                    <div className="truncate text-[10px] text-muted">
                      {account.email} · joined {new Date(account.createdAt).toLocaleDateString()} · {account.vehicle.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={account.role}
                      onChange={(e) => adminAction('role', account.id, e.target.value)}
                      className="rounded-lg border border-line bg-surface px-2 py-1.5 text-[10.5px] font-semibold text-fg outline-none"
                      aria-label={`Role for ${account.name}`}
                    >
                      <option value="passenger">Passenger</option>
                      <option value="driver">Driver</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      onClick={() => adminAction('active', account.id, !account.active)}
                      className={`rounded-lg border px-2 py-1.5 text-[10px] font-semibold transition ${
                        account.active ? 'border-ok/30 bg-ok/10 text-ok' : 'border-danger/30 bg-danger/10 text-danger'
                      }`}
                    >
                      {account.active ? 'Active' : 'Inactive'}
                    </button>
                    <button
                      onClick={() => {
                        if (account.id === user.id) return;
                        if (window.confirm(`Delete account for ${account.name}? This cannot be undone.`)) {
                          adminAction('delete', account.id);
                        }
                      }}
                      disabled={account.id === user.id}
                      className="grid h-7 w-7 place-items-center rounded-lg border border-line text-muted transition hover:border-danger/40 hover:text-danger disabled:opacity-30"
                      aria-label="Delete account"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <DataNote>Accounts are stored in this browser with PBKDF2-hashed passwords. Admin changes apply immediately.</DataNote>
          </div>
        </div>
      )}

      {tab === 'incidents' && (
        <div className="mt-4 space-y-2">
          {incidents.map((incident) => {
            const meta = INCIDENT_META[incident.category];
            const status = STATUS_META[incident.status];
            return (
              <div key={incident.id} className="rounded-xl border border-line bg-elevated/40 p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[11px] font-bold"
                      style={{ background: `${meta.color}18`, color: meta.color }}
                    >
                      {meta.label[0]}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11.5px] font-semibold text-fg">{meta.label}</span>
                        {incident.roadName && <span className="text-[10px] text-muted">· {incident.roadName}</span>}
                        <span
                          className="rounded-full border px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-wide"
                          style={{ color: status.color, borderColor: `${status.color}44`, background: `${status.color}12` }}
                        >
                          {status.label}
                        </span>
                        {incident.source === 'sample' && <Badge tone="neutral">Sample</Badge>}
                      </div>
                      <p className="mt-1 max-w-xl text-[10.5px] leading-snug text-muted">{incident.description}</p>
                      <div className="mt-1 text-[9px] text-muted">
                        {incident.reporterName} · {formatAgo(incident.updatedAt)} · {incident.confirms} confirm / {incident.denies} deny
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="soft" icon={<Check size={10} />} onClick={() => moderate(incident.id, 'verified')}>
                      Verify
                    </Button>
                    <Button size="sm" variant="secondary" icon={<ChevronRight size={10} />} onClick={() => moderate(incident.id, 'community')}>
                      Community
                    </Button>
                    <Button size="sm" variant="ghost" icon={<X size={10} />} onClick={() => moderate(incident.id, 'rejected')}>
                      Reject
                    </Button>
                    <Button size="sm" variant="ghost" icon={<CheckCircle2 size={10} />} onClick={() => moderate(incident.id, 'resolved')}>
                      Resolve
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
          {!incidents.length && <EmptyState icon={<ShieldAlert size={20} />} title="No incident reports" />}
          <DataNote>
            Incidents are community reports, not an official authority feed. Verification here is local to this
            build and does not represent government confirmation.
          </DataNote>
        </div>
      )}

      {tab === 'monitoring' && (
        <div className="mt-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="flex gap-1 overflow-x-auto no-scrollbar">
              {REGIONS.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setRegion(r.id)}
                  className={`rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                    regionId === r.id ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                  }`}
                >
                  {r.name}
                </button>
              ))}
            </div>
            <Badge tone="warn" dot>
              {MODEL_VERSION}
            </Badge>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {REGIONS.map((r) => {
              const list = Object.values(predictAll(graph, now, horizon, r.id));
              const avg = averageCongestion(list.reduce((acc, p) => ({ ...acc, [p.edgeId]: p }), {}));
              const stats = regionCongestionNow(graph, r.id, now, horizon);
              const anomalies = unusualPatterns(graph, r.id, now, horizon, 20).length;
              const active = incidents.filter((i) => i.regionId === r.id && i.status !== 'resolved' && i.status !== 'rejected').length;
              return (
                <div key={r.id} className="rounded-xl border border-line bg-elevated/40 p-3.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[12.5px] font-semibold text-fg">{r.name}</span>
                      <span className="text-[9.5px] text-muted">{r.nameBn}</span>
                    </div>
                    <Badge tone={avg > 0.6 ? 'danger' : avg > 0.4 ? 'warn' : 'ok'}>
                      {Math.round(avg * 100)}% load
                    </Badge>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[9.5px] text-muted">
                    <div>
                      <div className="uppercase tracking-wide">Speed</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-fg">{Math.round(stats.avgSpeed)} km/h</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wide">Incidents</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-fg">{active}</div>
                    </div>
                    <div>
                      <div className="uppercase tracking-wide">Anomalies</div>
                      <div className="mt-0.5 text-[13px] font-semibold text-fg">{anomalies}</div>
                    </div>
                  </div>
                  <div className="mt-2 rounded-lg bg-surface/60 px-2.5 py-2 text-[9px] leading-relaxed text-muted">
                    Source: {MODEL_SOURCE} · {list.length} modelled segments · {horizon}-min horizon
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 rounded-xl border border-line bg-surface/50 p-3.5">
            <SectionTitle icon={<Gauge size={12} />}>System health</SectionTitle>
            <div className="grid gap-2 text-[10.5px] text-muted sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg bg-elevated/40 px-2.5 py-2">
                <span>Offline routing graph</span>
                <Badge tone="ok">Available</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-elevated/40 px-2.5 py-2">
                <span>Weather feed</span>
                <Badge tone={navigator.onLine ? 'ok' : 'warn'}>{navigator.onLine ? 'Live' : 'Cached'}</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-elevated/40 px-2.5 py-2">
                <span>Prediction model</span>
                <Badge tone="warn">Simulated</Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-elevated/40 px-2.5 py-2">
                <span>Incident backend</span>
                <Badge tone={isSupabaseEnabled() ? 'ok' : 'neutral'}>{isSupabaseEnabled() ? 'Supabase' : 'Local only'}</Badge>
              </div>
            </div>
            <p className="mt-2 text-[9.5px] leading-relaxed text-muted">
              Traffic signals are never controlled by TRAFFICMIND AI. Signal timing analysis in Analytics is a
              hypothetical simulation and remains disconnected from infrastructure.
            </p>
          </div>
        </div>
      )}

      <div className="mt-5 flex items-center gap-2 text-[9.5px] text-muted">
        <UserCog size={11} /> Admin tools operate on local demo data in this build.
      </div>
    </div>
  );
}
