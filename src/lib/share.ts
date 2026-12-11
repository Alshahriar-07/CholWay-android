import QRCode from 'qrcode';
import type { Place, RouteMode, ShareSession, VehicleProfile } from './types';
import { load, save, token } from './storage';

export interface RouteSharePayload {
  v: 1;
  t: 'route';
  name?: string;
  from: Place;
  to: Place;
  profile: VehicleProfile;
  mode: RouteMode;
  distance: number;
  duration: number;
  createdAt: number;
}

const SESSIONS_KEY = 'share-sessions';

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code: string): string {
  const padded = code.replace(/-/g, '+').replace(/_/g, '/');
  const pad = padded.length % 4 ? '='.repeat(4 - (padded.length % 4)) : '';
  const binary = atob(padded + pad);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function encodeRoute(payload: RouteSharePayload): string {
  return toBase64Url(JSON.stringify(payload));
}

export function decodeRoute(code: string): RouteSharePayload | null {
  try {
    const parsed = JSON.parse(fromBase64Url(code));
    if (parsed?.t !== 'route' || !parsed.from || !parsed.to) return null;
    return parsed as RouteSharePayload;
  } catch {
    return null;
  }
}

export function routeShareUrl(payload: RouteSharePayload): string {
  return `${location.origin}${location.pathname}#/route/${encodeRoute(payload)}`;
}

export function tripShareUrl(sessionToken: string): string {
  return `${location.origin}${location.pathname}#/trip/${sessionToken}`;
}

export function parseAppHash(): { kind: 'route'; payload: RouteSharePayload } | { kind: 'trip'; token: string } | null {
  const hash = location.hash.replace(/^#\/?/, '');
  const [kind, value] = hash.split('/');
  if (!value) return null;
  if (kind === 'route') {
    const payload = decodeRoute(value);
    return payload ? { kind: 'route', payload } : null;
  }
  if (kind === 'trip') return { kind: 'trip', token: value };
  return null;
}

export async function makeQrDataUrl(text: string): Promise<string> {
  return QRCode.toDataURL(text, {
    margin: 1,
    width: 280,
    errorCorrectionLevel: 'M',
    color: { dark: '#101114', light: '#ffffff' },
  });
}

export function getSessions(): ShareSession[] {
  return load<ShareSession[]>(SESSIONS_KEY, []);
}

export function persistSessions(list: ShareSession[]): void {
  save(SESSIONS_KEY, list);
}

export function createSession(input: {
  origin: Place;
  destination: Place;
  profile: VehicleProfile;
  mode: RouteMode;
  distance: number;
  duration: number;
  expiryMinutes: number;
  sharerName: string;
}): ShareSession {
  const now = Date.now();
  const session: ShareSession = {
    token: token(7),
    origin: input.origin,
    destination: input.destination,
    profile: input.profile,
    mode: input.mode,
    distance: input.distance,
    duration: input.duration,
    progress: 0,
    consent: true,
    createdAt: now,
    expiresAt: now + input.expiryMinutes * 60 * 1000,
    revoked: false,
    sharerName: input.sharerName,
    lastUpdate: now,
    positions: [{ lat: input.origin.lat, lng: input.origin.lng }],
  };
  persistSessions([session, ...getSessions()]);
  return session;
}

export function updateSession(tokenValue: string, patch: Partial<ShareSession>): ShareSession | null {
  let updated: ShareSession | null = null;
  const list = getSessions().map((s) => {
    if (s.token !== tokenValue) return s;
    updated = { ...s, ...patch, lastUpdate: Date.now() };
    return updated;
  });
  persistSessions(list);
  return updated;
}

export function getSession(tokenValue: string): ShareSession | null {
  return getSessions().find((s) => s.token === tokenValue) ?? null;
}

export function revokeSession(tokenValue: string): void {
  updateSession(tokenValue, { revoked: true });
}

export function sessionState(session: ShareSession): 'live' | 'revoked' | 'expired' {
  if (session.revoked) return 'revoked';
  if (Date.now() > session.expiresAt) return 'expired';
  return 'live';
}

export function remainingLabel(session: ShareSession): string {
  const ms = session.expiresAt - Date.now();
  if (ms <= 0) return 'Expired';
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min left`;
  return `${Math.round(min / 60)} hr left`;
}
