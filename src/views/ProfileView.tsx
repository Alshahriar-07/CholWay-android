import { useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Bell,
  Bike,
  Car,
  CheckCircle2,
  Globe2,
  LogOut,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  Volume2,
  Zap,
} from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { Avatar, Badge, Button, DataNote, SectionTitle, Toggle, Segmented } from '../components/ui';
import { PROFILE_LABEL } from '../lib/labels';
import { isSupabaseEnabled } from '../lib/supabase';
import type { VehicleProfile } from '../lib/types';

export default function ProfileView() {
  const {
    user,
    loginUser,
    registerUser,
    logoutUser,
    updatePrefs,
    theme,
    setTheme,
    setView,
    setProfile,
    savedPlaces,
    favorites,
    pushToast,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<'passenger' | 'driver'>('passenger');
  const [vehicle, setVehicle] = useState<VehicleProfile>('car');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const result =
      mode === 'login'
        ? await loginUser(email, password)
        : await registerUser({ name, email, phone, password, role, vehicle });
    setBusy(false);
    if (!result.ok) setError(result.error ?? 'Something went wrong.');
    else {
      setPassword('');
      setMode('login');
    }
  };

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-md px-4 py-8 md:py-12">
        <div className="mb-5 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-accentSoft text-accent">
            <UserRound size={24} />
          </div>
          <h1 className="mt-3 font-display text-[24px] font-semibold text-fg">Welcome to TRAFFICMIND AI</h1>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            Sign in to keep preferences, saved places and favorite routes. The map stays fully usable as a guest.
          </p>
        </div>

        <div className="panel p-4">
          <div className="mb-4 flex gap-1 rounded-xl border border-line bg-bg/50 p-0.5">
            {(['login', 'register'] as const).map((m) => (
              <button
                key={m}
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`flex-1 rounded-[9px] py-2 text-[11.5px] font-semibold transition ${
                  mode === m ? 'bg-elevated text-fg shadow-soft' : 'text-muted'
                }`}
              >
                {m === 'login' ? 'Sign in' : 'Create account'}
              </button>
            ))}
          </div>

          <form onSubmit={submit} className="space-y-3">
            {mode === 'register' && (
              <Field label="Full name">
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="field" required />
              </Field>
            )}
            <Field label="Email">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="field"
                autoComplete="email"
                required
              />
            </Field>
            {mode === 'register' && (
              <Field label="Phone (optional)">
                <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+880 …" className="field" />
              </Field>
            )}
            <Field label="Password">
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                className="field"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                required
              />
            </Field>

            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Role</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as 'passenger' | 'driver')} className="field">
                    <option value="passenger">Passenger</option>
                    <option value="driver">Driver</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">Vehicle</label>
                  <select value={vehicle} onChange={(e) => setVehicle(e.target.value as VehicleProfile)} className="field">
                    <option value="car">Car</option>
                    <option value="rickshaw">Rickshaw</option>
                    <option value="ev_rickshaw">Electric rickshaw</option>
                    <option value="pedal_rickshaw">Pedal rickshaw</option>
                  </select>
                </div>
              </div>
            )}

            {error && <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-[10.5px] text-danger">{error}</p>}

            <Button type="submit" className="w-full" disabled={busy} icon={<ArrowRight size={14} />}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
            </Button>
          </form>

          <div className="mt-4 rounded-xl border border-line bg-elevated/50 p-3">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted">
              <Sparkles size={11} /> Demo accounts
            </div>
            <div className="mt-2 space-y-1.5">
              {[
                { label: 'Admin', email: 'admin@trafficmind.app', pass: 'admin1234' },
                { label: 'Passenger', email: 'rider@trafficmind.app', pass: 'rider1234' },
                { label: 'Rickshaw driver', email: 'driver@trafficmind.app', pass: 'driver1234' },
              ].map((account) => (
                <button
                  key={account.email}
                  onClick={() => {
                    setMode('login');
                    setEmail(account.email);
                    setPassword(account.pass);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-lg bg-surface px-2.5 py-1.5 text-left transition hover:bg-elevated"
                >
                  <span className="text-[10.5px] font-semibold text-fg">{account.label}</span>
                  <span className="font-mono text-[9px] text-muted">
                    {account.email} · {account.pass}
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[9px] leading-relaxed text-muted/80">
              Demo accounts are seeded locally in this browser. Passwords are PBKDF2-hashed, never stored in plain text.
            </p>
          </div>
        </div>
        <div className="mt-4 text-center text-[10px] text-muted">
          Guest data (saved places, reports, shares) stays on this device.
        </div>
        <style>{`.field{width:100%;border-radius:.75rem;border:1px solid var(--line);background:color-mix(in srgb,var(--elevated) 70%,transparent);padding:.6rem .75rem;font-size:12px;color:var(--fg);outline:none}.field:focus{border-color:color-mix(in srgb,var(--accent) 55%,transparent)}`}</style>
      </div>
    );
  }

  const prefs = user.prefs;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 md:px-8 md:py-8">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size={52} />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-[22px] font-semibold text-fg">{user.name}</h1>
              <Badge tone={user.role === 'admin' ? 'accent' : user.role === 'driver' ? 'info' : 'neutral'}>
                {user.role}
              </Badge>
            </div>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {user.email}
              {user.phone ? ` · ${user.phone}` : ''}
            </p>
            <p className="mt-0.5 text-[10px] text-muted">
              Joined {new Date(user.createdAt).toLocaleDateString()} · {user.vehicle.replace('_', ' ')}
            </p>
          </div>
        </div>
        <Button variant="secondary" size="sm" icon={<LogOut size={12} />} onClick={logoutUser}>
          Sign out
        </Button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="panel-flat p-3">
          <div className="text-[9.5px] uppercase tracking-wide text-muted">Saved places</div>
          <div className="mt-1 font-display text-[20px] font-semibold text-fg">{savedPlaces.length}</div>
        </div>
        <div className="panel-flat p-3">
          <div className="text-[9.5px] uppercase tracking-wide text-muted">Favorite routes</div>
          <div className="mt-1 font-display text-[20px] font-semibold text-fg">{favorites.length}</div>
        </div>
        <div className="panel-flat p-3">
          <div className="text-[9.5px] uppercase tracking-wide text-muted">Preferences</div>
          <div className="mt-1 font-display text-[20px] font-semibold text-fg">{prefs.lang === 'bn' ? 'বাংলা' : 'EN'}</div>
        </div>
      </div>

      <div className="mt-5">
        <SectionTitle icon={<Globe2 size={12} />}>Appearance</SectionTitle>
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elevated/50 px-3.5 py-3">
            <div>
              <div className="text-[12px] font-semibold text-fg">Theme</div>
              <div className="text-[10px] text-muted">Charcoal dark or warm light</div>
            </div>
            <Segmented<'dark' | 'light'>
              size="sm"
              value={theme}
              onChange={(v) => {
                setTheme(v);
                updatePrefs({ theme: v });
              }}
              options={[
                { value: 'dark', label: <span className="flex items-center gap-1"><Moon size={11} /> Dark</span> },
                { value: 'light', label: <span className="flex items-center gap-1"><Sun size={11} /> Light</span> },
              ]}
              className="w-[150px] shrink-0"
            />
          </div>
          <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-elevated/50 px-3.5 py-3">
            <div>
              <div className="text-[12px] font-semibold text-fg">Assistant language</div>
              <div className="text-[10px] text-muted">TrafficMind replies bilingually either way</div>
            </div>
            <Segmented<'en' | 'bn'>
              size="sm"
              value={prefs.lang}
              onChange={(v) => updatePrefs({ lang: v })}
              options={[
                { value: 'en', label: 'English' },
                { value: 'bn', label: 'বাংলা' },
              ]}
              className="w-[150px] shrink-0"
            />
          </div>
        </div>
      </div>

      <div className="mt-5">
        <SectionTitle icon={<Bike size={12} />}>Travel preferences</SectionTitle>
        <div className="space-y-2">
          <div className="rounded-xl border border-line bg-elevated/50 px-3.5 py-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[12px] font-semibold text-fg">Default vehicle</span>
              <Badge tone="neutral">{PROFILE_LABEL[user.vehicle]}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {(['car', 'rickshaw', 'ev_rickshaw', 'pedal_rickshaw'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => {
                    updatePrefs({ vehicle: v });
                    setProfile(v);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-[10.5px] font-semibold transition ${
                    user.vehicle === v ? 'border-accent/40 bg-accentSoft text-accent' : 'border-line text-muted'
                  }`}
                >
                  {v === 'car' ? <Car size={12} /> : v === 'pedal_rickshaw' ? <Bike size={12} /> : <Zap size={12} />}
                  {PROFILE_LABEL[v]}
                </button>
              ))}
            </div>
          </div>
          <Toggle
            checked={prefs.voiceGuidance}
            onChange={(v) => updatePrefs({ voiceGuidance: v })}
            label={<span className="flex items-center gap-1.5"><Volume2 size={12} /> Voice guidance</span>}
            description="Speak navigation instructions in driver mode (browser speech synthesis)."
          />
          <Toggle
            checked={prefs.shareLiveByDefault}
            onChange={(v) => updatePrefs({ shareLiveByDefault: v })}
            label={<span className="flex items-center gap-1.5"><Bell size={12} /> Pre-select live sharing consent</span>}
            description="Never shares automatically — you still confirm each trip."
          />
        </div>
      </div>

      <div className="mt-5">
        <SectionTitle icon={<ShieldCheck size={12} />}>Account & privacy</SectionTitle>
        <div className="space-y-2">
          {user.role === 'admin' && (
            <button
              onClick={() => setView('admin')}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accentSoft px-3.5 py-3 text-left transition hover:bg-accent/15"
            >
              <span>
                <span className="block text-[12px] font-semibold text-accent">Open admin dashboard</span>
                <span className="block text-[10px] text-accent/75">Users, incident moderation, traffic monitoring</span>
              </span>
              <ArrowRight size={14} className="text-accent" />
            </button>
          )}
          <div className="rounded-xl border border-line bg-surface/50 p-3.5 text-[10.5px] leading-relaxed text-muted">
            <div className="flex items-center gap-1.5 font-semibold text-fg">
              <CheckCircle2 size={12} className="text-ok" /> Local-first account
            </div>
            <p className="mt-1">
              This build stores accounts and preferences in this browser using PBKDF2-hashed passwords.
              No data is sent to a TRAFFICMIND AI server. Live trip sharing is limited to this device without a backend.
            </p>
            <p className="mt-1 text-[9.5px]">
              Backend: {isSupabaseEnabled() ? 'Supabase connected — incidents sync to the cloud.' : 'Local only. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env to enable Supabase.'}
            </p>
            <DataNote>Sign out to return to guest mode; saved places remain available per user.</DataNote>
          </div>
          <button
            onClick={() => {
              navigator.clipboard?.writeText('privacy@trafficmind.app').then(
                () => pushToast('ok', 'Privacy contact copied', 'privacy@trafficmind.app'),
                () => pushToast('info', 'Privacy contact', 'privacy@trafficmind.app'),
              );
            }}
            className="text-[10px] font-semibold text-muted underline-offset-2 hover:text-fg hover:underline"
          >
            Contact privacy team
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-[0.1em] text-muted">{label}</span>
      {children}
    </label>
  );
}
