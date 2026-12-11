import type { Role, StoredAccount, User, UserPrefs, VehicleProfile } from './types';
import { load, save, uid } from './storage';

const ACCOUNTS_KEY = 'accounts';
const SESSION_KEY = 'session';

const DEFAULT_PREFS: UserPrefs = {
  lang: 'en',
  theme: 'dark',
  voiceGuidance: true,
  shareLiveByDefault: false,
  vehicle: 'car',
};

function bytesToB64(bytes: Uint8Array): string {
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function b64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export async function hashPassword(password: string, saltB64?: string): Promise<{ hash: string; salt: string }> {
  const salt: Uint8Array<ArrayBuffer> = saltB64
    ? b64ToBytes(saltB64)
    : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 120000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return { hash: bytesToB64(new Uint8Array(bits)), salt: bytesToB64(salt) };
}

export async function verifyPassword(password: string, account: StoredAccount): Promise<boolean> {
  const { hash } = await hashPassword(password, account.salt);
  return hash === account.passwordHash;
}

export function publicUser(account: StoredAccount): User {
  const { passwordHash: _p, salt: _s, ...user } = account;
  return user;
}

export function getAccounts(): StoredAccount[] {
  return load<StoredAccount[]>(ACCOUNTS_KEY, []);
}

export function saveAccounts(accounts: StoredAccount[]): void {
  save(ACCOUNTS_KEY, accounts);
}

let seeded = false;

export async function ensureSeedAccounts(): Promise<StoredAccount[]> {
  const existing = getAccounts();
  if (seeded || existing.length > 0) {
    seeded = true;
    return existing;
  }
  const seedUsers: { name: string; email: string; role: Role; password: string; vehicle: VehicleProfile; phone?: string }[] = [
    { name: 'TRAFFICMIND AI Admin', email: 'admin@trafficmind.app', role: 'admin', password: 'admin1234', vehicle: 'car' },
    { name: 'Rafiq Hasan', email: 'rider@trafficmind.app', role: 'passenger', password: 'rider1234', vehicle: 'car', phone: '+880 1700 000000' },
    { name: 'Sohel Rana', email: 'driver@trafficmind.app', role: 'driver', password: 'driver1234', vehicle: 'ev_rickshaw', phone: '+880 1800 000000' },
  ];
  const accounts: StoredAccount[] = [];
  for (const u of seedUsers) {
    const { hash, salt } = await hashPassword(u.password);
    accounts.push({
      id: uid('user'),
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      active: true,
      createdAt: Date.now(),
      prefs: { ...DEFAULT_PREFS },
      vehicle: u.vehicle,
      avatarSeed: u.name,

      passwordHash: hash,
      salt,
    });
  }
  saveAccounts(accounts);
  seeded = true;
  return accounts;
}

export function getSessionUserId(): string | null {
  return load<string | null>(SESSION_KEY, null);
}

export function setSessionUserId(id: string | null): void {
  if (id) save(SESSION_KEY, id);
  else save(SESSION_KEY, null);
}

export async function register(input: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: Role;
  vehicle: VehicleProfile;
}): Promise<{ ok: true; user: User } | { ok: false; error: string }> {
  const accounts = getAccounts();
  const email = input.email.trim().toLowerCase();
  if (!input.name.trim()) return { ok: false, error: 'Please enter your name.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: 'Enter a valid email address.' };
  if (input.password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' };
  if (accounts.some((a) => a.email.toLowerCase() === email)) return { ok: false, error: 'An account with this email already exists.' };
  const { hash, salt } = await hashPassword(input.password);
  const account: StoredAccount = {
    id: uid('user'),
    name: input.name.trim(),
    email,
    phone: input.phone,
    role: input.role === 'admin' ? 'passenger' : input.role, // no self-service admin
    active: true,
    createdAt: Date.now(),
    prefs: { ...DEFAULT_PREFS, vehicle: input.vehicle },
    vehicle: input.vehicle,
    avatarSeed: input.name,
    passwordHash: hash,
    salt,
  };
  accounts.push(account);
  saveAccounts(accounts);
  setSessionUserId(account.id);
  return { ok: true, user: publicUser(account) };
}

export async function login(email: string, password: string): Promise<{ ok: true; user: User } | { ok: false; error: string }> {
  const accounts = getAccounts();
  const account = accounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
  if (!account) return { ok: false, error: 'No account found for this email.' };
  if (!account.active) return { ok: false, error: 'This account has been deactivated by an administrator.' };
  const valid = await verifyPassword(password, account);
  if (!valid) return { ok: false, error: 'Incorrect password.' };
  setSessionUserId(account.id);
  return { ok: true, user: publicUser(account) };
}

export function logout(): void {
  setSessionUserId(null);
}

export function updateAccount(id: string, patch: Partial<StoredAccount>): StoredAccount | null {
  const accounts = getAccounts();
  const idx = accounts.findIndex((a) => a.id === id);
  if (idx === -1) return null;
  accounts[idx] = { ...accounts[idx], ...patch };
  saveAccounts(accounts);
  return accounts[idx];
}

export function adminSetActive(id: string, active: boolean): void {
  updateAccount(id, { active });
}

export function adminSetRole(id: string, role: Role): void {
  updateAccount(id, { role });
}

export function adminDelete(id: string): void {
  saveAccounts(getAccounts().filter((a) => a.id !== id));
}

export function defaultPreferences(): UserPrefs {
  return { ...DEFAULT_PREFS };
}
