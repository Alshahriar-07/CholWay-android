import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  AssistantMessage,
  FavoriteRoute,
  Horizon,
  Incident,
  IncidentCategory,
  IncidentStatus,
  OfflineRegionRecord,
  Place,
  RegionId,
  RouteMode,
  RoutePlan,
  SavedPlace,
  ShareSession,
  Toast,
  User,
  UserPrefs,
  VehicleProfile,
  WeatherSnapshot,
} from '../lib/types';
import { PLACES, REGION_MAP, REGIONS, regionForPoint } from '../lib/regions';
import { getGraph, nearestEdge, routeOptions } from '../lib/graph';
import type { RoadGraph } from '../lib/types';
import { getIncidents, createIncident, moderateIncident, voteIncident, pullIncidentsFromSupabase, type NewIncident } from '../lib/incidents';
import { isSupabaseEnabled } from '../lib/supabase';
import { fetchWeather } from '../lib/weather';
import { listOfflineRegions, deleteOfflineRegion, saveOfflineRegion } from '../lib/db';
import {
  adminDelete,
  adminSetActive,
  adminSetRole,
  ensureSeedAccounts,
  getSessionUserId,
  login,
  logout,
  publicUser,
  register,
  updateAccount,
} from '../lib/auth';
import { load, save, uid } from '../lib/storage';
import { answerAssistant, seedAssistant } from '../lib/assistant';
import {
  createSession,
  getSession,
  parseAppHash,
  revokeSession,
  updateSession,
  type RouteSharePayload,
} from '../lib/share';
import { addFavorite, getFavorites, getSavedPlaces, removeFavorite, toggleSavedPlace } from '../lib/userData';
import { haversine } from '../lib/geo';

export type View =
  | 'map'
  | 'traffic'
  | 'navigate'
  | 'rickshaw'
  | 'activity'
  | 'sharing'
  | 'incidents'
  | 'analytics'
  | 'predictions'
  | 'admin'
  | 'profile'
  | 'offline';
export type SheetState = 'peek' | 'half' | 'full';
export type PickMode = 'none' | 'destination' | 'origin' | 'incident';

export interface DriveState {
  active: boolean;
  planKey: string;
  progress: number;
  position: { lat: number; lng: number };
  startedAt: number;
}

export interface SharedView {
  kind: 'route';
  payload: RouteSharePayload;
}

export interface SharedTripView {
  kind: 'trip';
  token: string;
}

interface AppContextValue {
  theme: 'dark' | 'light';
  setTheme: (theme: 'dark' | 'light') => void;
  toggleTheme: () => void;

  user: User | null;
  loginUser: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  registerUser: (input: { name: string; email: string; phone?: string; password: string; role: 'passenger' | 'driver'; vehicle: VehicleProfile }) => Promise<{ ok: boolean; error?: string }>;
  logoutUser: () => void;
  updatePrefs: (patch: Partial<UserPrefs>) => void;
  refreshUser: () => void;
  accountTick: number;
  adminAction: (kind: 'role' | 'active' | 'delete', userId: string, value?: unknown) => void;

  view: View;
  setView: (view: View) => void;

  regionId: RegionId;
  region: (typeof REGIONS)[number];
  setRegion: (id: RegionId) => void;

  origin: Place;
  destination: Place | null;
  setOrigin: (place: Place) => void;
  setDestination: (place: Place | null) => void;
  chooseDestinationById: (id: string) => void;

  profile: VehicleProfile;
  setProfile: (p: VehicleProfile) => void;
  rickshawType: 'pedal' | 'ev';
  setRickshawType: (t: 'pedal' | 'ev') => void;

  horizon: Horizon;
  setHorizon: (h: Horizon) => void;

  graph: RoadGraph;
  routes: RoutePlan[];
  selectedRoute: RoutePlan | null;
  selectRoute: (key: string) => void;
  setMode: (mode: RouteMode) => void;
  mode: RouteMode;
  now: Date;

  incidents: Incident[];
  addIncident: (input: NewIncident) => void;
  vote: (id: string, dir: 'confirm' | 'deny') => void;
  moderate: (id: string, status: IncidentStatus, note?: string) => void;
  incidentComposerOpen: boolean;
  openIncidentComposer: () => void;
  closeIncidentComposer: () => void;
  pendingPick: { lat: number; lng: number } | null;
  clearPendingPick: () => void;

  weather: WeatherSnapshot | null;
  weatherLoading: boolean;
  refreshWeather: () => void;

  online: boolean;
  offlineRegions: OfflineRegionRecord[];
  downloading: Partial<Record<RegionId, number>>;
  downloadRegion: (id: RegionId) => Promise<void>;
  removeRegion: (id: RegionId) => Promise<void>;

  trafficOn: boolean;
  setTrafficOn: (v: boolean) => void;
  incidentsOn: boolean;
  setIncidentsOn: (v: boolean) => void;
  routeVisible: boolean;
  setRouteVisible: (v: boolean) => void;
  mapStyle: 'standard' | 'minimal';
  setMapStyle: (v: 'standard' | 'minimal') => void;

  savedPlaces: SavedPlace[];
  toggleSavePlace: (place: Place) => void;
  favorites: FavoriteRoute[];
  addFavoriteRoute: (name: string) => void;
  removeFavoriteRoute: (id: string) => void;

  toasts: Toast[];
  pushToast: (kind: Toast['kind'], title: string, detail?: string) => void;
  dismissToast: (id: string) => void;

  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  sheet: SheetState;
  setSheet: (s: SheetState) => void;

  assistantOpen: boolean;
  setAssistantOpen: (v: boolean) => void;
  messages: AssistantMessage[];
  sendAssistant: (text: string) => void;

  shareDialog: 'route' | 'live' | null;
  setShareDialog: (v: 'route' | 'live' | null) => void;
  liveSession: ShareSession | null;
  startLiveShare: (expiryMinutes: number, sharerName: string) => ShareSession | null;
  revokeLiveShare: () => void;

  drive: DriveState | null;
  startDrive: () => void;
  stopDrive: () => void;
  driverMode: boolean;
  setDriverMode: (v: boolean) => void;

  pickMode: PickMode;
  setPickMode: (m: PickMode) => void;
  handleMapClick: (lat: number, lng: number) => void;
  locateMe: () => void;
  locating: boolean;

  shared: SharedView | SharedTripView | null;
  closeShared: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_ORIGIN: Place = {
  id: 'origin-default',
  name: 'Shahbagh (simulated location)',
  nameBn: 'শাহবাগ (সিমুলেটেড)',
  lat: 23.7405,
  lng: 90.3945,
  regionId: 'dhaka',
  category: 'pin',
  simulated: true,
};

function placeNameFromPoint(lat: number, lng: number): Place {
  const regionId = regionForPoint(lat, lng) ?? 'dhaka';
  const graph = getGraph();
  const edge = nearestEdge(graph, lat, lng);
  const pin: Place = {
    id: uid('pin'),
    name: edge ? `Dropped pin · ${edge.name}` : 'Dropped pin',
    lat,
    lng,
    regionId,
    category: 'pin',
  };
  return pin;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const graph = useMemo(() => getGraph(), []);

  const [theme, setThemeState] = useState<'dark' | 'light'>(() => load<'dark' | 'light'>('theme', 'dark'));
  const [user, setUser] = useState<User | null>(null);
  const [accountTick, setAccountTick] = useState(0);
  const [view, setViewState] = useState<View>('map');
  const [regionId, setRegionIdState] = useState<RegionId>('dhaka');
  const [origin, setOriginState] = useState<Place>(DEFAULT_ORIGIN);
  const [destination, setDestinationState] = useState<Place | null>(null);
  const [profile, setProfileState] = useState<VehicleProfile>('car');
  const [rickshawType, setRickshawType] = useState<'pedal' | 'ev'>('ev');
  const [horizon, setHorizon] = useState<Horizon>(15);
  const [now, setNow] = useState(new Date());
  const [selectedKey, setSelectedKey] = useState<string>('');
  const [incidents, setIncidents] = useState<Incident[]>(() => getIncidents());

  useEffect(() => {
    if (!isSupabaseEnabled()) return;
    void pullIncidentsFromSupabase().then((list) => {
      if (list) setIncidents(list);
    });
  }, []);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [offlineRegions, setOfflineRegions] = useState<OfflineRegionRecord[]>([]);
  const [downloading, setDownloading] = useState<Partial<Record<RegionId, number>>>({});
  const [trafficOn, setTrafficOn] = useState(true);
  const [incidentsOn, setIncidentsOn] = useState(true);
  const [routeVisible, setRouteVisible] = useState(true);
  const [mapStyle, setMapStyleState] = useState<'standard' | 'minimal'>(() => load<'standard' | 'minimal'>('mapStyle', 'standard'));
  const [savedPlaces, setSavedPlaces] = useState<SavedPlace[]>([]);
  const [favorites, setFavorites] = useState<FavoriteRoute[]>(() => getFavorites('guest'));
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sheet, setSheet] = useState<SheetState>('peek');
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [seedAssistant()]);
  const [shareDialog, setShareDialog] = useState<'route' | 'live' | null>(null);
  const [liveSession, setLiveSession] = useState<ShareSession | null>(null);
  const [drive, setDrive] = useState<DriveState | null>(null);
  const [driverMode, setDriverMode] = useState(false);
  const [pickMode, setPickMode] = useState<PickMode>('none');
  const [pendingPick, setPendingPick] = useState<{ lat: number; lng: number } | null>(null);
  const [incidentComposerOpen, setIncidentComposerOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [shared, setShared] = useState<SharedView | SharedTripView | null>(() => {
    const parsed = parseAppHash();
    if (!parsed) return null;
    return parsed.kind === 'route' ? { kind: 'route', payload: parsed.payload } : { kind: 'trip', token: parsed.token };
  });

  const region = REGION_MAP[regionId];
  const userId = user?.id ?? 'guest';

  const pushToast = useCallback((kind: Toast['kind'], title: string, detail?: string) => {
    const toast: Toast = { id: uid('toast'), kind, title, detail };
    setToasts((prev) => [...prev.slice(-2), toast]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), 4600);
  }, []);

  const dismissToast = useCallback((id: string) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  /* Theme ------------------------------------------------------------ */
  const setTheme = useCallback((next: 'dark' | 'light') => {
    setThemeState(next);
    save('theme', next);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.documentElement.classList.toggle('light', theme === 'light');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101114' : '#f5f6f8');
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme(theme === 'dark' ? 'light' : 'dark'), [theme, setTheme]);

  /* Auth ------------------------------------------------------------- */
  const refreshUser = useCallback(() => {
    const accounts = ensureSeedAccounts();
    void accounts.then((list) => {
      const id = getSessionUserId();
      const found = list.find((a) => a.id === id);
      if (found && found.active) setUser(publicUser(found));
      else setUser(null);
      setAccountTick((t) => t + 1);
    });
  }, []);

  useEffect(() => {
    void ensureSeedAccounts().then((list) => {
      const id = getSessionUserId();
      const found = list.find((a) => a.id === id);
      if (found && found.active) setUser(publicUser(found));
    });
  }, []);

  const loginUser = useCallback(
    async (email: string, password: string) => {
      const res = await login(email, password);
      if (res.ok) {
        setUser(res.user);
        setTheme(res.user.prefs.theme);
        pushToast('ok', `Welcome back, ${res.user.name.split(' ')[0]}`, `Signed in as ${res.user.role}`);
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    [pushToast, setTheme],
  );

  const registerUser = useCallback<AppContextValue['registerUser']>(
    async (input) => {
      const res = await register(input);
      if (res.ok) {
        setUser(res.user);
        pushToast('ok', 'Account created', 'Your TRAFFICMIND AI profile is ready.');
        return { ok: true };
      }
      return { ok: false, error: res.error };
    },
    [pushToast],
  );

  const logoutUser = useCallback(() => {
    logout();
    setUser(null);
    pushToast('info', 'Signed out', 'Guest mode keeps the map usable.');
  }, [pushToast]);

  const updatePrefs = useCallback(
    (patch: Partial<UserPrefs>) => {
      if (!user) return;
      const nextPrefs = { ...user.prefs, ...patch };
      updateAccount(user.id, { prefs: nextPrefs, vehicle: patch.vehicle ?? user.vehicle });
      setUser({ ...user, prefs: nextPrefs, vehicle: patch.vehicle ?? user.vehicle });
      if (patch.theme) setTheme(patch.theme);
      setAccountTick((t) => t + 1);
    },
    [user, setTheme],
  );

  const adminAction = useCallback<AppContextValue['adminAction']>(
    (kind, targetId, value) => {
      if (kind === 'role') adminSetRole(targetId, value as 'passenger' | 'driver' | 'admin');
      if (kind === 'active') adminSetActive(targetId, Boolean(value));
      if (kind === 'delete') adminDelete(targetId);
      setAccountTick((t) => t + 1);
      if (user?.id === targetId && kind !== 'role') refreshUser();
      pushToast('ok', 'Account updated', 'Changes are saved locally.');
    },
    [pushToast, refreshUser, user?.id],
  );

  /* Favorites / saved places ---------------------------------------- */
  useEffect(() => {
    setSavedPlaces(getSavedPlaces(userId));
    setFavorites(getFavorites(userId));
  }, [userId]);

  const toggleSavePlace = useCallback(
    (place: Place) => {
      const next = toggleSavedPlace(userId, place);
      setSavedPlaces(next);
      pushToast('ok', next.some((p) => p.id === place.id) ? 'Saved to your places' : 'Removed from saved places', place.name);
    },
    [userId, pushToast],
  );


  /* Clock ------------------------------------------------------------ */
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  /* Incidents -------------------------------------------------------- */
  const addIncident = useCallback(
    (input: NewIncident) => {
      const created = createIncident(input);
      setIncidents(getIncidents());
      setIncidentComposerOpen(false);
      setPendingPick(null);
      pushToast('ok', 'Report submitted', 'Status: pending until the community confirms it.');
      return created;
    },
    [pushToast],
  );

  const vote = useCallback(
    (id: string, dir: 'confirm' | 'deny') => {
      setIncidents(voteIncident(id, dir));
      pushToast('ok', dir === 'confirm' ? 'Confirmation added' : 'Reported as inaccurate', 'Thanks — community signal updated.');
    },
    [pushToast],
  );

  const moderate = useCallback(
    (id: string, status: IncidentStatus, note?: string) => {
      setIncidents(moderateIncident(id, status, note));
      pushToast('ok', 'Moderation saved', `Incident marked ${status}.`);
    },
    [pushToast],
  );

  /* Weather ---------------------------------------------------------- */
  const [weatherTick, setWeatherTick] = useState(0);
  const refreshWeather = useCallback(() => setWeatherTick((t) => t + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setWeatherLoading(true);
    fetchWeather(region, controller.signal)
      .then((snapshot) => setWeather(snapshot))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') setWeather(null);
      })
      .finally(() => setWeatherLoading(false));
    return () => controller.abort();
  }, [region, weatherTick, online]);

  useEffect(() => {
    const id = window.setInterval(() => setWeatherTick((t) => t + 1), 15 * 60_000);
    return () => window.clearInterval(id);
  }, []);

  /* Online ----------------------------------------------------------- */
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  /* Offline regions -------------------------------------------------- */
  useEffect(() => {
    void listOfflineRegions().then(setOfflineRegions);
  }, []);

  const downloadRegion = useCallback(
    async (id: RegionId) => {
      if (downloading[id] != null) return;
      setDownloading((d) => ({ ...d, [id]: 3 }));
      const tick = window.setInterval(() => {
        setDownloading((d) => ({ ...d, [id]: Math.min(92, Math.round((d[id] ?? 0) + 6 + Math.random() * 12)) }));
      }, 180);
      try {
        const graphNow = getGraph();
        const nodes = Object.fromEntries(
          Object.entries(graphNow.nodes).filter(([, n]) => n.regionId === id),
        );
        const edges = Object.values(graphNow.edges).filter((e) => e.regionId === id && !e.intercity);
        const places = PLACES.filter((p) => p.regionId === id);
        const payload = {
          record: {
            regionId: id,
            savedAt: Date.now(),
            nodes: Object.keys(nodes).length,
            edges: edges.length,
            places: places.length,
            bytes: new Blob([JSON.stringify({ nodes, edges, places })]).size,
            version: 1,
          },
          nodes,
          edges,
          places,
        };
        await saveOfflineRegion(payload);
        setDownloading((d) => ({ ...d, [id]: 100 }));
        setOfflineRegions(await listOfflineRegions());
        pushToast('ok', `${REGION_MAP[id].name} saved offline`, 'Road graph and places stored in IndexedDB.');
      } catch {
        pushToast('danger', 'Download failed', 'This browser blocked IndexedDB. Offline save is unavailable.');
      } finally {
        window.clearInterval(tick);
        window.setTimeout(() => {
          setDownloading((d) => {
            const next = { ...d };
            delete next[id];
            return next;
          });
        }, 450);
      }
    },
    [downloading, pushToast],
  );

  const removeRegion = useCallback(
    async (id: RegionId) => {
      try {
        await deleteOfflineRegion(id);
        setOfflineRegions(await listOfflineRegions());
        pushToast('info', `${REGION_MAP[id].name} removed`, 'Offline graph data deleted from this device.');
      } catch {
        pushToast('danger', 'Could not remove region', 'IndexedDB is unavailable.');
      }
    },
    [pushToast],
  );

  /* Routing ---------------------------------------------------------- */
  const routes = useMemo(() => {
    if (!destination) return [];
    return routeOptions(
      { graph, now, horizon, weather, incidents },
      origin,
      destination,
      profile,
      ['fastest', 'shortest', 'balanced', 'traffic', 'weather'],
    );
  }, [graph, destination, origin, profile, now, horizon, weather, incidents]);

  const selectedRoute = useMemo(() => {
    const match = routes.find((r) => r.key === selectedKey && r.available);
    if (match) return match;
    return routes.find((r) => r.available) ?? routes[0] ?? null;
  }, [routes, selectedKey]);

  const mode: RouteMode = selectedRoute?.mode ?? 'traffic';

  const selectRoute = useCallback((key: string) => {
    setSelectedKey(key);
  }, []);

  const setMode = useCallback(
    (nextMode: RouteMode) => {
      const plan = routes.find(
        (r) => r.available && (r.mode === nextMode || r.aliases.includes(nextMode)),
      );
      setSelectedKey(plan?.key ?? '');
    },
    [routes],
  );

  const setProfile = useCallback((next: VehicleProfile) => {
    setProfileState(next);
    setSelectedKey('');
  }, []);

  const setRegion = useCallback(
    (id: RegionId) => {
      setRegionIdState(id);
      const center = REGION_MAP[id];
      const seedPlace =
        PLACES.filter((p) => p.regionId === id).sort(
          (a, b) =>
            haversine({ lat: a.lat, lng: a.lng }, { lat: center.center[1], lng: center.center[0] }) -
            haversine({ lat: b.lat, lng: b.lng }, { lat: center.center[1], lng: center.center[0] }),
        )[0] ?? DEFAULT_ORIGIN;
      setOriginState({ ...seedPlace, name: `${seedPlace.name} (start)`, simulated: true });
      setDestinationState(null);
      setSelectedKey('');
      setSheet('peek');
    },
    [],
  );

  const setView = useCallback((next: View) => {
    setViewState(next);
    setSheet(next === 'map' || next === 'traffic' ? 'peek' : 'half');
    if (next === 'rickshaw') {
      setProfileState((p) => (p === 'pedal_rickshaw' || p === 'ev_rickshaw' ? p : 'ev_rickshaw'));
      setRickshawType('ev');
      setSelectedKey('');
    }
    if (next === 'navigate') {
      setProfileState((p) => (p === 'ev_rickshaw' || p === 'pedal_rickshaw' ? 'car' : p));
      setSelectedKey('');
    }
  }, []);

  const chooseRickshawType = useCallback((type: 'pedal' | 'ev') => {
    setRickshawType(type);
    setProfileState(type === 'pedal' ? 'pedal_rickshaw' : 'ev_rickshaw');
    setSelectedKey('');
  }, []);

  const setDestination = useCallback((place: Place | null) => {
    setDestinationState(place);
    setSelectedKey('');
    if (place) {
      setViewState('navigate');
      setSheet('half');
      setPickMode('none');
    }
  }, []);

  const chooseDestinationById = useCallback(
    (id: string) => {
      const place = PLACES.find((p) => p.id === id) ?? savedPlaces.find((p) => p.id === id);
      if (place) setDestination(place);
    },
    [savedPlaces, setDestination],
  );

  const setOrigin = useCallback((place: Place) => {
    setOriginState(place);
    setSelectedKey('');
  }, []);

  const addFavoriteRoute = useCallback(
    (name: string) => {
      if (!destination) return;
      const next = addFavorite(userId, { name, origin, destination, profile, mode });
      setFavorites(next);
      pushToast('ok', 'Route saved', `${name} · ${destination.name}`);
    },
    [userId, destination, origin, profile, mode, pushToast],
  );

  const removeFavoriteRoute = useCallback(
    (id: string) => {
      setFavorites(removeFavorite(userId, id));
      pushToast('info', 'Route removed', 'Favorite deleted from this device.');
    },
    [userId, pushToast],
  );

  /* Map click -------------------------------------------------------- */
  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      if (pickMode === 'incident') {
        setPendingPick({ lat, lng });
        setPickMode('none');
        setIncidentComposerOpen(true);
        return;
      }
      const pin = placeNameFromPoint(lat, lng);
      if (pickMode === 'origin') {
        setOriginState({ ...pin, id: uid('origin'), name: `Start · ${pin.name}` });
        setPickMode('none');
        pushToast('info', 'Starting point set', pin.name);
        return;
      }
      setDestinationState(pin);
      setSelectedKey('');
      setPickMode('none');
      setViewState('navigate');
      setSheet('half');
      pushToast('info', 'Destination pinned', pin.name);
    },
    [pickMode, pushToast],
  );

  const locateMe = useCallback(() => {
    if (!navigator.geolocation) {
      pushToast('warn', 'GPS unavailable', 'This browser does not expose geolocation.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        const regionIdNow = regionForPoint(latitude, longitude);
        const place: Place = {
          id: 'origin-gps',
          name: regionIdNow ? 'My location (GPS)' : 'My location (outside map regions)',
          lat: latitude,
          lng: longitude,
          regionId: regionIdNow ?? regionId,
          category: 'pin',
        };
        setOriginState(place);
        setSelectedKey('');
        if (regionIdNow && regionIdNow !== regionId) setRegionIdState(regionIdNow);
        pushToast(
          regionIdNow ? 'ok' : 'warn',
          regionIdNow ? 'Location updated' : 'Outside supported regions',
          regionIdNow
            ? `GPS fix ±${Math.round(position.coords.accuracy)} m`
            : 'Routing will snap to the nearest node in the active region.',
        );
        setLocating(false);
      },
      (error) => {
        pushToast('warn', 'Could not get GPS fix', error.message);
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  }, [pushToast, regionId]);

  /* Drive simulation ------------------------------------------------- */
  const routeRef = useRef<RoutePlan | null>(selectedRoute);
  useEffect(() => {
    routeRef.current = selectedRoute;
  }, [selectedRoute]);

  const startDrive = useCallback(() => {
    const plan = routeRef.current;
    if (!plan || !plan.available) {
      pushToast('warn', 'No route to drive', 'Choose a destination and an available route first.');
      return;
    }
    const first = plan.coords[0];
    setDrive({
      active: true,
      planKey: plan.key,
      progress: 0.01,
      position: { lat: first[1], lng: first[0] },
      startedAt: Date.now(),
    });
    setSelectedKey(plan.key);
    pushToast('ok', 'Demo navigation started', `${plan.label} route · simulated movement, not live GPS.`);
    if (user?.prefs.voiceGuidance) {
      try {
        const u = new SpeechSynthesisUtterance('Navigation started. Follow the highlighted route.');
        window.speechSynthesis?.speak(u);
      } catch {
        /* speech is optional */
      }
    }
  }, [pushToast, user?.prefs.voiceGuidance]);

  const stopDrive = useCallback(() => {
    setDrive(null);
    setDriverMode(false);
    pushToast('info', 'Navigation ended', 'Demo drive stopped.');
  }, [pushToast]);

  useEffect(() => {
    if (!drive?.active) return;
    const plan = routeRef.current;
    if (!plan) return;
    const interval = window.setInterval(() => {
      setDrive((prev) => {
        if (!prev) return prev;
        const next = Math.min(1, prev.progress + 0.011);
        const pos = interpolatePlan(plan.coords, next);
        return { ...prev, progress: next, position: pos };
      });
    }, 750);
    return () => window.clearInterval(interval);
  }, [drive?.active]);

  useEffect(() => {
    if (!drive) return;
    if (liveSession) {
      const updated = updateSession(liveSession.token, {
        progress: drive.progress,
        positions: [...liveSession.positions, drive.position].slice(-60),
      });
      if (updated && (drive.progress >= 1 || Math.random() < 0.35)) setLiveSession(updated);
    }
    if (drive.progress >= 1 && drive.active) {
      setDrive({ ...drive, active: false });
      pushToast('ok', 'You have arrived', 'Demo trip complete. Live sharing stays available until it expires.');
    }
  }, [drive?.progress]); // eslint-disable-line react-hooks/exhaustive-deps

  /* Live sharing ----------------------------------------------------- */
  const startLiveShare = useCallback(
    (expiryMinutes: number, sharerName: string) => {
      if (!selectedRoute || !destination) {
        pushToast('warn', 'Nothing to share yet', 'Select a destination and route first.');
        return null;
      }
      if (liveSession) {
        setLiveSession(getSession(liveSession.token));
        return liveSession;
      }
      const session = createSession({
        origin,
        destination,
        profile,
        mode: selectedRoute.mode,
        distance: selectedRoute.distance,
        duration: selectedRoute.duration,
        expiryMinutes,
        sharerName,
      });
      setLiveSession(session);
      pushToast('ok', 'Live trip sharing on', `Link expires in ${expiryMinutes} minutes. You can revoke it any time.`);
      return session;
    },
    [selectedRoute, destination, liveSession, origin, profile, pushToast],
  );

  const revokeLiveShare = useCallback(() => {
    if (!liveSession) return;
    revokeSession(liveSession.token);
    setLiveSession({ ...liveSession, revoked: true, lastUpdate: Date.now() });
    pushToast('info', 'Live sharing revoked', 'The shared link can no longer show your trip.');
  }, [liveSession, pushToast]);

  /* Assistant -------------------------------------------------------- */
  const sendAssistant = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const userMsg: AssistantMessage = {
        id: uid('msg'),
        role: 'user',
        text: trimmed,
        createdAt: Date.now(),
      };
      const reply = answerAssistant(trimmed, {
        regionId,
        graph,
        incidents,
        weather,
        origin,
        destination,
        routes,
        profile,
        now,
        horizon,
        lang: user?.prefs.lang ?? 'en',
      });
      setMessages((prev) => [...prev, userMsg, reply]);
    },
    [regionId, graph, incidents, weather, origin, destination, routes, profile, now, horizon, user?.prefs.lang],
  );

  /* Hash sharing ----------------------------------------------------- */
  useEffect(() => {
    const onHash = () => {
      const parsed = parseAppHash();
      if (!parsed) {
        setShared(null);
        return;
      }
      setShared(parsed.kind === 'route' ? { kind: 'route', payload: parsed.payload } : { kind: 'trip', token: parsed.token });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const closeShared = useCallback(() => {
    if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    setShared(null);
  }, []);

  const value: AppContextValue = {
    theme,
    setTheme,
    toggleTheme,
    user,
    loginUser,
    registerUser,
    logoutUser,
    updatePrefs,
    refreshUser,
    accountTick,
    adminAction,
    view,
    setView,
    regionId,
    region,
    setRegion,
    origin,
    destination,
    setOrigin,
    setDestination,
    chooseDestinationById,
    profile,
    setProfile,
    rickshawType,
    setRickshawType: chooseRickshawType,
    horizon,
    setHorizon,
    graph,
    routes,
    selectedRoute,
    selectRoute,
    setMode,
    mode,
    now,
    incidents,
    addIncident,
    vote,
    moderate,
    incidentComposerOpen,
    openIncidentComposer: () => setIncidentComposerOpen(true),
    closeIncidentComposer: () => {
      setIncidentComposerOpen(false);
      setPendingPick(null);
    },
    pendingPick,
    clearPendingPick: () => setPendingPick(null),
    weather,
    weatherLoading,
    refreshWeather,
    online,
    offlineRegions,
    downloading,
    downloadRegion,
    removeRegion,
    trafficOn,
    setTrafficOn,
    incidentsOn,
    setIncidentsOn,
    routeVisible,
    setRouteVisible,
    mapStyle,
    setMapStyle: (style) => {
      setMapStyleState(style);
      save('mapStyle', style);
    },
    savedPlaces,
    toggleSavePlace,
    favorites,
    addFavoriteRoute,
    removeFavoriteRoute,
    toasts,
    pushToast,
    dismissToast,
    sidebarCollapsed,
    setSidebarCollapsed,
    sheet,
    setSheet,
    assistantOpen,
    setAssistantOpen,
    messages,
    sendAssistant,
    shareDialog,
    setShareDialog,
    liveSession,
    startLiveShare,
    revokeLiveShare,
    drive,
    startDrive,
    stopDrive,
    driverMode,
    setDriverMode,
    pickMode,
    setPickMode,
    handleMapClick,
    locateMe,
    locating,
    shared,
    closeShared,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

function interpolatePlan(coords: [number, number][], t: number): { lat: number; lng: number } {
  if (!coords.length) return { lat: 0, lng: 0 };
  if (coords.length === 1) return { lat: coords[0][1], lng: coords[0][0] };
  const segments: { a: [number, number]; b: [number, number]; len: number }[] = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const a = coords[i];
    const b = coords[i + 1];
    const len = haversine({ lat: a[1], lng: a[0] }, { lat: b[1], lng: b[0] });
    total += len;
    segments.push({ a, b, len });
  }
  let target = total * Math.min(1, Math.max(0, t));
  for (const seg of segments) {
    if (target <= seg.len) {
      const ratio = seg.len === 0 ? 0 : target / seg.len;
      return {
        lat: seg.a[1] + (seg.b[1] - seg.a[1]) * ratio,
        lng: seg.a[0] + (seg.b[0] - seg.a[0]) * ratio,
      };
    }
    target -= seg.len;
  }
  const last = coords[coords.length - 1];
  return { lat: last[1], lng: last[0] };
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

