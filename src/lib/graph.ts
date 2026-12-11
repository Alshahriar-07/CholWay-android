import { REGIONS, ROAD_NAMES } from './regions';
import { haversine, hashString, rng } from './geo';
import type {
  Place,
  RoadClass,
  RoadEdge,
  RoadGraph,
  RoadNode,
  Region,
  RegionId,
  RouteMode,
  RoutePlan,
  VehicleProfile,
  WeatherSnapshot,
  Incident,
  Horizon,
} from './types';
import { predictEdge } from './traffic';

/* ------------------------------------------------------------------ */
/* Free-flow speeds (km/h), conservative for dense South Asian cities. */
/* ------------------------------------------------------------------ */
export const CLASS_SPEED: Record<RoadClass, number> = {
  expressway: 68,
  highway: 56,
  arterial: 38,
  collector: 27,
  local: 19,
  narrow: 11,
  pedestrian: 4.5,
};

const RICKSHAW_SPEED: Record<RoadClass, number> = {
  expressway: 0,
  highway: 0,
  arterial: 12,
  collector: 14,
  local: 12,
  narrow: 9,
  pedestrian: 0,
};

export const CLASS_LABEL: Record<RoadClass, string> = {
  expressway: 'Expressway',
  highway: 'Highway',
  arterial: 'Arterial road',
  collector: 'Collector road',
  local: 'Local street',
  narrow: 'Narrow lane',
  pedestrian: 'Pedestrian only',
};

const EXPRESSWAY_NAMES: Partial<Record<RegionId, string>> = {
  dhaka: 'Dhaka Elevated Expressway',
  chattogram: 'Chattogram Outer Ring Road',
  gazipur: 'Gazipur Bypass Expressway',
  savar: 'Savar Bypass Expressway',
};

function isRickshawClass(cls: RoadClass): boolean {
  return cls === 'collector' || cls === 'local' || cls === 'narrow';
}

function buildRegion(region: Region): { nodes: Record<string, RoadNode>; edges: RoadEdge[] } {
  const [w, s, e, n] = region.bbox;
  const rand = rng(hashString(`roads-${region.id}-v3`));
  const nodeId = (i: number, j: number) => `${region.id}-n${i}-${j}`;
  const nodes: Record<string, RoadNode> = {};
  const latStep = (n - s) / (region.rows - 1);
  const lngStep = (e - w) / (region.cols - 1);
  const pool = ROAD_NAMES[region.id];

  for (let i = 0; i < region.rows; i++) {
    for (let j = 0; j < region.cols; j++) {
      const jitter = 0.26;
      const lat = s + latStep * i + (rand() - 0.5) * latStep * jitter;
      const lng = w + lngStep * j + (rand() - 0.5) * lngStep * jitter;
      const id = nodeId(i, j);
      nodes[id] = { id, lat, lng, regionId: region.id, degree: 0 };
    }
  }

  const edges: RoadEdge[] = [];
  const pushEdge = (
    a: RoadNode,
    b: RoadNode,
    cls: RoadClass,
    name: string,
    opts: { intercity?: boolean } = {},
  ) => {
    let rickshawOk = isRickshawClass(cls);
    if (cls === 'arterial' && rand() < 0.32) rickshawOk = false; // some main roads restrict rickshaws
    const floodRisk = Math.min(0.95, Math.max(0.05, rand() * 0.7 + (cls === 'narrow' || cls === 'local' ? 0.18 : 0)));
    edges.push({
      id: `e-${region.id}-${edges.length}-${a.id}-${b.id}`,
      from: a.id,
      to: b.id,
      cls,
      name,
      length: Math.max(45, haversine(a, b)),
      regionId: region.id,
      rickshawOk,
      floodRisk,
      intercity: opts.intercity,
    });
    a.degree += 1;
    b.degree += 1;
  };

  const arteryRow = Math.round((region.rows - 1) * 0.62);
  const arteryCol = Math.round((region.cols - 1) * 0.45);

  for (let i = 0; i < region.rows; i++) {
    for (let j = 0; j < region.cols; j++) {
      const here = nodes[nodeId(i, j)];
      if (j < region.cols - 1) {
        const target = nodes[nodeId(i, j + 1)];
        let cls: RoadClass;
        if (i === arteryRow) cls = 'arterial';
        else if (i === region.rows - 1) cls = 'collector';
        else {
          const r = rand();
          cls = r < 0.16 ? 'narrow' : r < 0.5 ? 'local' : 'collector';
        }
        pushEdge(here, target, cls, pool[(i * region.cols + j) % pool.length]);
      }
      if (i < region.rows - 1) {
        const target = nodes[nodeId(i + 1, j)];
        let cls: RoadClass;
        if (j === arteryCol) cls = 'arterial';
        else if (j === 0) cls = 'collector';
        else {
          const r = rand();
          cls = r < 0.14 ? 'narrow' : r < 0.46 ? 'local' : 'collector';
        }
        pushEdge(here, target, cls, pool[(i * region.cols + j + 5) % pool.length]);
      }
    }
  }

  // A high-speed bypass across the region: cars only.
  const expresswayName = EXPRESSWAY_NAMES[region.id];
  if (expresswayName) {
    pushEdge(nodes[nodeId(0, 0)], nodes[nodeId(region.rows - 1, region.cols - 1)], 'expressway', expresswayName);
  }
  // Intercity / national highways leaving the core.
  if (region.id === 'dhaka') {
    pushEdge(nodes[nodeId(0, region.cols - 1)], nodes[nodeId(region.rows - 1, region.cols - 2)], 'highway', 'Dhaka–Chattogram Highway (N1)');
    pushEdge(nodes[nodeId(0, 1)], nodes[nodeId(region.rows - 1, 0)], 'highway', 'Dhaka–Aricha Highway (N5)');
  }
  if (region.id === 'chattogram') {
    pushEdge(nodes[nodeId(0, 0)], nodes[nodeId(region.rows - 1, region.cols - 1)], 'highway', 'Chattogram–Cox’s Bazar Highway (N1)');
  }
  if (region.id === 'gazipur') {
    pushEdge(nodes[nodeId(0, 0)], nodes[nodeId(region.rows - 1, region.cols - 1)], 'highway', 'Dhaka–Mymensingh Highway (N3)');
  }
  if (region.id === 'savar') {
    pushEdge(nodes[nodeId(0, 0)], nodes[nodeId(region.rows - 1, region.cols - 1)], 'highway', 'Nabinagar–Kaliakair Highway');
  }

  // Pedestrian-only shortcuts keep the graph honest about vehicle restrictions.
  for (let k = 0; k < 2; k++) {
    const i = 1 + Math.floor(rand() * (region.rows - 2));
    const j = 1 + Math.floor(rand() * (region.cols - 2));
    if (i < region.rows - 1 && j < region.cols - 1) {
      pushEdge(nodes[nodeId(i, j)], nodes[nodeId(i + 1, j + 1)], 'pedestrian', `${pool[k % pool.length]} Footpath`);
    }
  }

  return { nodes, edges };
}

let cachedGraph: RoadGraph | null = null;

export function getGraph(): RoadGraph {
  if (cachedGraph) return cachedGraph;
  const nodes: Record<string, RoadNode> = {};
  const edges: RoadEdge[] = [];
  for (const region of REGIONS) {
    const built = buildRegion(region);
    Object.assign(nodes, built.nodes);
    edges.push(...built.edges);
  }
  const graph: RoadGraph = { nodes, edges: {}, adjacency: {} };
  for (const edge of edges) graph.edges[edge.id] = edge;

  // Intercity connectors between regional gateways.
  const near = (lat: number, lng: number): RoadNode => {
    let best: RoadNode | null = null;
    let bestD = Infinity;
    for (const node of Object.values(graph.nodes)) {
      const d = haversine({ lat, lng }, node);
      if (d < bestD) {
        bestD = d;
        best = node;
      }
    }
    return best!;
  };
  const connectors: { a: RoadNode; b: RoadNode; name: string }[] = [
    { a: near(23.8516, 90.4035), b: near(23.899, 90.402), name: 'Dhaka–Gazipur Highway (N3)' },
    { a: near(23.8069, 90.3687), b: near(23.843, 90.29), name: 'Dhaka–Savar Highway' },
    { a: near(23.9002, 90.305), b: near(23.95, 90.385), name: 'Ashulia–Board Bazar Link' },
    { a: near(23.7104, 90.4346), b: near(22.374, 91.79), name: 'Dhaka–Chattogram Highway (N1)' },
  ];
  for (const c of connectors) {
    if (!c.a || !c.b) continue;
    const edge: RoadEdge = {
      id: `e-intercity-${c.a.id}-${c.b.id}`,
      from: c.a.id,
      to: c.b.id,
      cls: 'highway',
      name: c.name,
      length: haversine(c.a, c.b),
      regionId: c.a.regionId,
      rickshawOk: false,
      floodRisk: 0.35,
      intercity: true,
    };
    graph.edges[edge.id] = edge;
    c.a.degree += 1;
    c.b.degree += 1;
  }

  for (const node of Object.values(graph.nodes)) graph.adjacency[node.id] = [];
  for (const edge of Object.values(graph.edges)) {
    if (!graph.adjacency[edge.from]) graph.adjacency[edge.from] = [];
    if (!graph.adjacency[edge.to]) graph.adjacency[edge.to] = [];
    graph.adjacency[edge.from].push({ edgeId: edge.id, to: edge.to });
    graph.adjacency[edge.to].push({ edgeId: edge.id, to: edge.from });
  }
  cachedGraph = graph;
  return graph;
}

export function nearestNode(
  graph: RoadGraph,
  lat: number,
  lng: number,
  regionId?: RegionId,
): RoadNode {
  let best: RoadNode | null = null;
  let bestD = Infinity;
  for (const node of Object.values(graph.nodes)) {
    if (regionId && node.regionId !== regionId) continue;
    const d = haversine({ lat, lng }, node);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best ?? Object.values(graph.nodes)[0];
}

export function placeNode(graph: RoadGraph, place: { lat: number; lng: number; regionId: RegionId }): RoadNode {
  return nearestNode(graph, place.lat, place.lng, place.regionId);
}

export function edgeMidpoint(graph: RoadGraph, edge: RoadEdge): { lat: number; lng: number } {
  const a = graph.nodes[edge.from];
  const b = graph.nodes[edge.to];
  return { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
}

export function nearestEdge(graph: RoadGraph, lat: number, lng: number): RoadEdge | null {
  let best: RoadEdge | null = null;
  let bestD = Infinity;
  for (const edge of Object.values(graph.edges)) {
    const mid = edgeMidpoint(graph, edge);
    const d = haversine({ lat, lng }, mid);
    if (d < bestD) {
      bestD = d;
      best = edge;
    }
  }
  return best;
}

/* ------------------------------------------------------------------ */
/* Routing                                                             */
/* ------------------------------------------------------------------ */

export function canUseEdge(edge: RoadEdge, profile: VehicleProfile): boolean {
  if (edge.cls === 'pedestrian') return false;
  if (profile === 'car') return true;
  if (edge.intercity) return false;
  return edge.rickshawOk && (edge.cls === 'arterial' || edge.cls === 'collector' || edge.cls === 'local' || edge.cls === 'narrow');
}

export interface RouteContext {
  graph: RoadGraph;
  now?: Date;
  horizon?: Horizon;
  weather?: WeatherSnapshot | null;
  incidents?: Incident[];
}

function closedEdges(ctx: RouteContext, profile: VehicleProfile): Set<string> {
  const closed = new Set<string>();
  const incidents = ctx.incidents ?? [];
  for (const inc of incidents) {
    const hard =
      inc.status === 'verified' ||
      (profile !== 'car' && inc.status === 'community');
    if (!hard) continue;
    if (!['closure', 'diversion'].includes(inc.category)) continue;
    for (const edge of Object.values(ctx.graph.edges)) {
      const mid = edgeMidpoint(ctx.graph, edge);
      if (haversine(inc, mid) < 260) closed.add(edge.id);
    }
  }
  return closed;
}

const MODE_LABEL: Record<RouteMode, string> = {
  fastest: 'Fastest',
  shortest: 'Shortest',
  balanced: 'Balanced',
  traffic: 'Traffic-aware',
  weather: 'Weather-aware',
};

const MODE_COLOR: Record<RouteMode, string> = {
  fastest: '#FF6B2C',
  shortest: '#5AA9FF',
  balanced: '#B48CFF',
  traffic: '#35C48B',
  weather: '#48C6DE',
};

interface WeightedEdge {
  edge: RoadEdge;
  pred: ReturnType<typeof predictEdge>;
  time: number;
}

function weightFor(mode: RouteMode, w: WeightedEdge, profile: VehicleProfile, weather: WeatherSnapshot | null | undefined): number {
  const isRickshaw = profile !== 'car';
  const cong = w.pred.congestion;
  const congGain = isRickshaw ? 0.4 : 1;
  const rainSlow = weather && weather.rainMm > 0.2 ? 1.14 : 1;
  const distanceKm = w.edge.length / 1000;

  switch (mode) {
    case 'shortest':
      return w.edge.length * (isRickshaw ? 1.35 : 1); // rickshaws prefer shorter backstreets
    case 'fastest':
      return w.time * (1 + 0.3 * cong * congGain);
    case 'traffic':
      return w.time * (1 + 1.7 * cong * congGain) + (w.pred.anomaly ? w.time * 0.4 : 0);
    case 'balanced':
      return w.time * (1 + 0.8 * cong * congGain) + distanceKm * 9;
    case 'weather': {
      let cost = w.time * (1 + 1.1 * cong * congGain) * rainSlow;
      if (weather) {
        const riskMul = weather.floodRisk === 'high' ? 5 : weather.floodRisk === 'moderate' ? 2.4 : 1;
        if (w.edge.floodRisk > 0.5) cost *= riskMul;
        if (weather.rainMm > 4 && w.edge.floodRisk > 0.6) cost *= 1.8;
      }
      return cost;
    }
  }
}

function dijkstra(
  ctx: RouteContext,
  start: string,
  goal: string,
  mode: RouteMode,
  profile: VehicleProfile,
  closed: Set<string>,
  now: Date,
  horizon: Horizon,
): string[] | null {
  const graph = ctx.graph;
  const dist: Record<string, number> = {};
  const prev: Record<string, { node: string; edge: string }> = {};
  const visited = new Set<string>();
  const queue: { node: string; cost: number }[] = [{ node: start, cost: 0 }];
  dist[start] = 0;

  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const current = queue.shift()!;
    if (visited.has(current.node)) continue;
    visited.add(current.node);
    if (current.node === goal) break;
    for (const link of graph.adjacency[current.node] ?? []) {
      if (visited.has(link.to)) continue;
      const edge = graph.edges[link.edgeId];
      if (!canUseEdge(edge, profile)) continue;
      if (closed.has(edge.id)) continue;
      const pred = predictEdge(edge, now, horizon);
      const time = edge.length / ((profile === 'car' ? CLASS_SPEED[edge.cls] : RICKSHAW_SPEED[edge.cls]) * (1000 / 3600));
      const cost = current.cost + weightFor(mode, { edge, pred, time }, profile, ctx.weather);
      if (dist[link.to] === undefined || cost < dist[link.to]) {
        dist[link.to] = cost;
        prev[link.to] = { node: current.node, edge: edge.id };
        queue.push({ node: link.to, cost });
      }
    }
  }

  if (!visited.has(goal)) return null;
  const path: string[] = [];
  let cur = goal;
  while (cur !== start) {
    const step = prev[cur];
    if (!step) return null;
    path.push(step.edge);
    cur = step.node;
  }
  return path.reverse();
}

export function routeOptions(
  ctx: RouteContext,
  origin: Place,
  destination: Place,
  profile: VehicleProfile,
  modes: RouteMode[] = ['fastest', 'shortest', 'balanced', 'traffic', 'weather'],
): RoutePlan[] {
  const graph = ctx.graph;
  const start = placeNode(graph, origin);
  const goal = placeNode(graph, destination);
  const now = ctx.now ?? new Date();
  const horizon = ctx.horizon ?? 15;
  const closed = closedEdges(ctx, profile);
  const signatureToPlan = new Map<string, RoutePlan>();
  const plans: RoutePlan[] = [];

  for (const mode of modes) {
    const edgeIds = dijkstra(ctx, start.id, goal.id, mode, profile, closed, now, horizon);
    if (!edgeIds) {
      plans.push({
        key: `${mode}-${profile}`,
        mode,
        profile,
        label: MODE_LABEL[mode],
        color: MODE_COLOR[mode],
        edgeIds: [],
        coords: [],
        distance: 0,
        duration: 0,
        congestion: 0,
        warnings: [],
        available: false,
        reason:
          profile !== 'car' && (origin.regionId !== destination.regionId || edgeIds === null)
            ? 'No rickshaw-accessible route. Rickshaws are not permitted on highways or intercity roads.'
            : 'No drivable route found between these points in the local graph.',
        aliases: [],
      });
      continue;
    }
    const signature = edgeIds.join('|');
    const duplicate = signatureToPlan.get(signature);
    if (duplicate) {
      duplicate.aliases.push(mode);
      continue;
    }

    let distance = 0;
    let freeTime = 0;
    let congSum = 0;
    const warnings: string[] = [];
    for (const id of edgeIds) {
      const edge = graph.edges[id];
      const pred = predictEdge(edge, now, horizon);
      const speed = profile === 'car' ? CLASS_SPEED[edge.cls] : RICKSHAW_SPEED[edge.cls];
      distance += edge.length;
      freeTime += edge.length / (speed * (1000 / 3600));
      congSum += pred.congestion * edge.length;
    }
    // Build ordered geometry directly from the edge path.
    const ordered: [number, number][] = [];
    let cursor = start.id;
    ordered.push([graph.nodes[start.id].lng, graph.nodes[start.id].lat]);
    for (const id of edgeIds) {
      const edge = graph.edges[id];
      cursor = edge.from === cursor ? edge.to : edge.from;
      ordered.push([graph.nodes[cursor].lng, graph.nodes[cursor].lat]);
    }

    const congestion = distance > 0 ? congSum / distance : 0;
    const weatherSlow = ctx.weather && ctx.weather.rainMm > 0.2 ? 1.12 : 1;
    const duration = freeTime * (1 + 0.75 * congestion) * weatherSlow;

    if (congestion > 0.62) warnings.push('Heavy predicted congestion on this route');
    if (ctx.weather?.floodRisk === 'high') warnings.push('Waterlogging risk — flood-prone lanes penalised');
    if (closed.size > 0) warnings.push(`${closed.size} closure-affected segments excluded`);
    if (profile !== 'car') {
      warnings.push('Uses narrow, local and re-checked rickshaw-permitted streets only');
    }
    if (edgeIds.some((id) => graph.edges[id].intercity)) {
      warnings.push('Includes an intercity highway segment');
    }

    plans.push({
      key: `${mode}-${profile}`,
      mode,
      profile,
      label: MODE_LABEL[mode],
      color: MODE_COLOR[mode],
      edgeIds,
      coords: ordered,
      distance,
      duration,
      congestion,
      warnings,
      available: true,
      aliases: [],
    });
    signatureToPlan.set(signature, plans[plans.length - 1]);
  }
  return plans;
}

export function routeGeoJSON(plan: RoutePlan): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: plan.available
      ? [
          {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: plan.coords },
          },
        ]
      : [],
  };
}

export function graphGeoJSON(graph: RoadGraph): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = Object.values(graph.edges).map((edge) => {
    const a = graph.nodes[edge.from];
    const b = graph.nodes[edge.to];
    return {
      type: 'Feature',
      properties: {
        id: edge.id,
        cls: edge.cls,
        name: edge.name,
        rickshawOk: edge.rickshawOk,
        intercity: !!edge.intercity,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [a.lng, a.lat],
          [b.lng, b.lat],
        ],
      },
    };
  });
  return { type: 'FeatureCollection', features };
}
