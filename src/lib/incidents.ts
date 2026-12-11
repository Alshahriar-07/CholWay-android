import type { Incident, IncidentCategory, IncidentStatus, RegionId } from './types';
import { load, save, uid } from './storage';
import { supabase } from './supabase';

const KEY = 'incidents';

export const INCIDENT_META: Record<
  IncidentCategory,
  { label: string; labelBn: string; color: string; icon: string }
> = {
  accident: { label: 'Accident', labelBn: 'দুর্ঘটনা', color: '#EF4444', icon: 'accident' },
  closure: { label: 'Road closure', labelBn: 'সড়ক বন্ধ', color: '#EF4444', icon: 'closure' },
  construction: { label: 'Construction', labelBn: 'নির্মাণকাজ', color: '#F59E0B', icon: 'construction' },
  flooding: { label: 'Flooding', labelBn: ' জলাবদ্ধতা', color: '#48C6DE', icon: 'flooding' },
  breakdown: { label: 'Breakdown', labelBn: 'গাড়ি নষ্ট', color: '#B48CFF', icon: 'breakdown' },
  diversion: { label: 'Diversion', labelBn: 'ডাইভারশন', color: '#F59E0B', icon: 'diversion' },
  hazard: { label: 'Road hazard', labelBn: 'সড়ক ঝুঁকি', color: '#FF9A3D', icon: 'hazard' },
};

export const STATUS_META: Record<IncidentStatus, { label: string; color: string }> = {
  pending: { label: 'Pending', color: '#B7B9C2' },
  community: { label: 'Community confirmed', color: '#5AA9FF' },
  verified: { label: 'Admin verified', color: '#22C55E' },
  rejected: { label: 'Rejected', color: '#8A6A6A' },
  resolved: { label: 'Resolved', color: '#6B7280' },
};

function seedIncidents(): Incident[] {
  const now = Date.now();
  const base: Omit<Incident, 'id' | 'createdAt' | 'updatedAt'>[] = [
    {
      category: 'accident',
      status: 'community',
      description: 'Two vehicles collided near Mirpur 10 flyover; one lane partially blocked.',
      regionId: 'dhaka',
      lat: 23.8061,
      lng: 90.3683,
      reporterName: 'Nusrat J.',
      confirms: 7,
      denies: 0,
      source: 'sample',
      roadName: 'Mirpur Road',
    },
    {
      category: 'construction',
      status: 'verified',
      description: 'Road works between Farmgate and Kawran Bazar. Left lane closed until evening.',
      regionId: 'dhaka',
      lat: 23.7549,
      lng: 90.3922,
      reporterName: 'TRAFFICMIND AI Admin',
      confirms: 11,
      denies: 1,
      source: 'sample',
      roadName: 'Kazi Nazrul Islam Avenue',
    },
    {
      category: 'flooding',
      status: 'community',
      description: 'Waterlogging under the Jatrabari flyover after overnight rain. Rickshaws advised to divert.',
      regionId: 'dhaka',
      lat: 23.7113,
      lng: 90.4339,
      reporterName: 'Imran H.',
      confirms: 5,
      denies: 0,
      source: 'sample',
      roadName: 'Jatrabari Road',
    },
    {
      category: 'hazard',
      status: 'pending',
      description: 'Deep pothole on the Gulshan 2 slip road, hard to see at night.',
      regionId: 'dhaka',
      lat: 23.7921,
      lng: 90.4071,
      reporterName: 'Tania R.',
      confirms: 1,
      denies: 0,
      source: 'sample',
      roadName: 'Gulshan Avenue',
    },
    {
      category: 'closure',
      status: 'verified',
      description: 'Port Connecting Road section closed for emergency repair. Use CDA Avenue.',
      regionId: 'chattogram',
      lat: 22.3184,
      lng: 91.8018,
      reporterName: 'TRAFFICMIND AI Admin',
      confirms: 9,
      denies: 0,
      source: 'sample',
      roadName: 'Port Connecting Road',
    },
    {
      category: 'breakdown',
      status: 'community',
      description: 'Broken-down truck blocking the Savar-bound lane near Nabinagar.',
      regionId: 'savar',
      lat: 23.8422,
      lng: 90.2921,
      reporterName: 'Milon K.',
      confirms: 3,
      denies: 0,
      source: 'sample',
      roadName: 'Nabinagar–Kaliakair Road',
    },
    {
      category: 'flooding',
      status: 'pending',
      description: 'Standing water at Board Bazar bus stop making the approach slippery.',
      regionId: 'gazipur',
      lat: 23.9506,
      lng: 90.3862,
      reporterName: 'Shakil A.',
      confirms: 0,
      denies: 0,
      source: 'sample',
      roadName: 'Board Bazar Link Road',
    },
  ];
  return base.map((item, idx) => ({
    ...item,
    id: `sample-${idx + 1}`,
    createdAt: now - (idx + 1) * 37 * 60 * 1000,
    updatedAt: now - idx * 12 * 60 * 1000,
  }));
}

export function getIncidents(): Incident[] {
  const stored = load<Incident[] | null>(KEY, null);
  if (stored) return stored;
  const seeded = seedIncidents();
  save(KEY, seeded);
  return seeded;
}

export function persistIncidents(list: Incident[]): void {
  save(KEY, list);
}

function incidentToRow(inc: Incident) {
  return {
    id: inc.id,
    category: inc.category,
    status: inc.status,
    description: inc.description,
    region_id: inc.regionId,
    lat: inc.lat,
    lng: inc.lng,
    reporter_name: inc.reporterName,
    confirms: inc.confirms,
    denies: inc.denies,
    image: inc.image ?? null,
    road_name: inc.roadName ?? null,
    source: inc.source,
    admin_note: inc.adminNote ?? null,
    created_at: new Date(inc.createdAt).toISOString(),
    updated_at: new Date(inc.updatedAt).toISOString(),
  };
}

function rowToIncident(row: any): Incident {
  return {
    id: row.id,
    category: row.category,
    status: row.status,
    description: row.description,
    regionId: row.region_id,
    lat: row.lat,
    lng: row.lng,
    reporterName: row.reporter_name,
    confirms: row.confirms,
    denies: row.denies,
    image: row.image ?? undefined,
    roadName: row.road_name ?? undefined,
    source: row.source,
    adminNote: row.admin_note ?? undefined,
    createdAt: new Date(row.created_at).getTime(),
    updatedAt: new Date(row.updated_at).getTime(),
  };
}

async function pushIncident(inc: Incident): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('incidents').upsert(incidentToRow(inc), { onConflict: 'id' });
  } catch {
    /* backend optional; local data remains authoritative */
  }
}

export async function pullIncidentsFromSupabase(): Promise<Incident[] | null> {
  if (!supabase) return null;
  try {
    const { data, error } = await supabase.from('incidents').select('*').order('created_at', { ascending: false });
    if (error || !data || data.length === 0) return null;
    const list = data.map(rowToIncident);
    persistIncidents(list);
    return list;
  } catch {
    return null;
  }
}

export interface NewIncident {
  category: IncidentCategory;
  description: string;
  lat: number;
  lng: number;
  regionId: RegionId;
  reporterName: string;
  image?: string;
  roadName?: string;
}

export function createIncident(input: NewIncident): Incident {
  const now = Date.now();
  const incident: Incident = {
    id: uid('inc'),
    category: input.category,
    status: 'pending',
    description: input.description.trim(),
    regionId: input.regionId,
    lat: input.lat,
    lng: input.lng,
    reporterName: input.reporterName || 'Anonymous',
    confirms: 0,
    denies: 0,
    image: input.image,
    roadName: input.roadName,
    source: 'user',
    createdAt: now,
    updatedAt: now,
  };
  const list = getIncidents();
  persistIncidents([incident, ...list]);
  void pushIncident(incident);
  return incident;
}

export function voteIncident(id: string, direction: 'confirm' | 'deny'): Incident[] {
  const list = getIncidents().map((inc) => {
    if (inc.id !== id) return inc;
    const confirms = inc.confirms + (direction === 'confirm' ? 1 : 0);
    const denies = inc.denies + (direction === 'deny' ? 1 : 0);
    let status = inc.status;
    if (status === 'pending' && confirms >= 3) status = 'community';
    return { ...inc, confirms, denies, status, updatedAt: Date.now() };
  });
  persistIncidents(list);
  const updated = list.find((i) => i.id === id);
  if (updated) void pushIncident(updated);
  return list;
}

export function moderateIncident(id: string, status: IncidentStatus, adminNote?: string): Incident[] {
  const list = getIncidents().map((inc) =>
    inc.id === id ? { ...inc, status, adminNote, updatedAt: Date.now() } : inc,
  );
  persistIncidents(list);
  const updated = list.find((i) => i.id === id);
  if (updated) void pushIncident(updated);
  return list;
}

export function visibleIncidents(list: Incident[]): Incident[] {
  return list.filter((i) => i.status !== 'rejected' && i.status !== 'resolved');
}
