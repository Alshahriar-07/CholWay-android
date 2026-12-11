export type RegionId = 'dhaka' | 'savar' | 'gazipur' | 'chattogram';

export type RoadClass =
  | 'expressway'
  | 'highway'
  | 'arterial'
  | 'collector'
  | 'local'
  | 'narrow'
  | 'pedestrian';

export type PlaceCategory =
  | 'landmark'
  | 'education'
  | 'health'
  | 'market'
  | 'transport'
  | 'park'
  | 'food'
  | 'office'
  | 'pin';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Place extends LatLng {
  id: string;
  name: string;
  nameBn?: string;
  regionId: RegionId;
  category: PlaceCategory;
  address?: string;
  simulated?: boolean;
}

export interface Region {
  id: RegionId;
  name: string;
  nameBn: string;
  center: [number, number]; // lng, lat
  bbox: [number, number, number, number]; // w, s, e, n
  rows: number;
  cols: number;
  gridLabel: string;
}

export interface RoadNode {
  id: string;
  lat: number;
  lng: number;
  regionId: RegionId;
  label?: string;
  degree: number;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  cls: RoadClass;
  name: string;
  length: number; // metres
  regionId: RegionId;
  rickshawOk: boolean;
  floodRisk: number; // 0..1
  intercity?: boolean;
}

export interface RoadGraph {
  nodes: Record<string, RoadNode>;
  edges: Record<string, RoadEdge>;
  adjacency: Record<string, { edgeId: string; to: string }[]>;
}

export type VehicleProfile = 'car' | 'rickshaw' | 'ev_rickshaw' | 'pedal_rickshaw';
export type RouteMode = 'fastest' | 'shortest' | 'balanced' | 'traffic' | 'weather';

export interface RoutePlan {
  key: string;
  mode: RouteMode;
  profile: VehicleProfile;
  label: string;
  color: string;
  edgeIds: string[];
  coords: [number, number][];
  distance: number;
  duration: number;
  congestion: number;
  warnings: string[];
  available: boolean;
  reason?: string;
  aliases: RouteMode[];
  blockedByRickshawRule?: number;
}

export type IncidentCategory =
  | 'accident'
  | 'closure'
  | 'construction'
  | 'flooding'
  | 'breakdown'
  | 'diversion'
  | 'hazard';

export type IncidentStatus = 'pending' | 'community' | 'verified' | 'rejected' | 'resolved';

export interface Incident extends LatLng {
  id: string;
  category: IncidentCategory;
  status: IncidentStatus;
  description: string;
  regionId: RegionId;
  createdAt: number;
  updatedAt: number;
  reporterName: string;
  confirms: number;
  denies: number;
  image?: string; // compressed data URL
  source: 'user' | 'sample';
  adminNote?: string;
  roadName?: string;
}

export type Role = 'passenger' | 'driver' | 'admin';

export interface UserPrefs {
  lang: 'en' | 'bn';
  theme: 'dark' | 'light';
  voiceGuidance: boolean;
  shareLiveByDefault: boolean;
  vehicle: VehicleProfile;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: Role;
  active: boolean;
  createdAt: number;
  prefs: UserPrefs;
  vehicle: VehicleProfile;
  avatarSeed: string;
}

export interface StoredAccount extends User {
  passwordHash: string;
  salt: string;
}

export interface SavedPlace extends Place {
  savedAt: number;
  userId: string;
}

export interface FavoriteRoute {
  id: string;
  userId: string;
  name: string;
  origin: Place;
  destination: Place;
  profile: VehicleProfile;
  mode: RouteMode;
  createdAt: number;
}

export interface EdgePrediction {
  edgeId: string;
  congestion: number; // 0..1
  speedKmh: number;
  confidence: number; // 0..1
  anomaly: boolean;
  level: 'low' | 'moderate' | 'heavy' | 'severe';
}

export type Horizon = 15 | 30 | 60 | 180;

export interface WeatherSnapshot {
  tempC: number;
  rainMm: number;
  probability: number;
  windKph: number;
  code: number;
  condition: string;
  conditionBn: string;
  source: 'Open-Meteo' | 'simulated';
  fetchedAt: number;
  floodRisk: 'low' | 'moderate' | 'high';
  locationName: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  bn?: string;
  actions?: { label: string; kind: 'destination' | 'view' | 'share' | 'report'; value: string }[];
  dataNote?: string;
  createdAt: number;
}

export interface ShareSession {
  token: string;
  origin: Place;
  destination: Place;
  profile: VehicleProfile;
  mode: RouteMode;
  distance: number;
  duration: number;
  progress: number; // 0..1
  consent: boolean;
  createdAt: number;
  expiresAt: number;
  revoked: boolean;
  sharerName: string;
  lastUpdate: number;
  positions: { lat: number; lng: number }[];
}

export interface OfflineRegionRecord {
  regionId: RegionId;
  savedAt: number;
  nodes: number;
  edges: number;
  places: number;
  bytes: number;
  version: number;
}

export interface Toast {
  id: string;
  kind: 'info' | 'ok' | 'warn' | 'danger';
  title: string;
  detail?: string;
}
