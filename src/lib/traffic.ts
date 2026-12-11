import type {
  EdgePrediction,
  Horizon,
  Incident,
  RegionId,
  RoadEdge,
  RoadGraph,
  RoadNode,
} from './types';
import { hashString, rng, clamp, seededUnit } from './geo';

/**
 * TRAFFICMIND AI traffic engine — MODEL v1.4 (simulated).
 *
 * This is a transparent, deterministic simulation model: a time-of-day
 * demand curve, road-class capacity and region multipliers, plus seeded
 * variation. It is NOT a live feed. Every prediction surfaced in the UI is
 * labelled "simulated" and carries a confidence score and timestamp.
 */

export const MODEL_VERSION = 'v1.4-sim';
export const MODEL_SOURCE = 'TRAFFICMIND AI traffic engine · simulated demand model';

const CLASS_FACTOR: Record<RoadEdge['cls'], number> = {
  expressway: 0.72,
  highway: 0.82,
  arterial: 1,
  collector: 0.9,
  local: 0.78,
  narrow: 0.6,
  pedestrian: 0.12,
};

const REGION_FACTOR: Record<RegionId, number> = {
  dhaka: 1.05,
  chattogram: 0.92,
  gazipur: 0.88,
  savar: 0.8,
};

export const LEVEL_COLOR: Record<EdgePrediction['level'], string> = {
  low: '#22C55E',
  moderate: '#F59E0B',
  heavy: '#FF9A3D',
  severe: '#EF4444',
};

export function levelFor(congestion: number): EdgePrediction['level'] {
  if (congestion >= 0.78) return 'severe';
  if (congestion >= 0.58) return 'heavy';
  if (congestion >= 0.34) return 'moderate';
  return 'low';
}

function gauss(x: number, mu: number, sigma: number): number {
  return Math.exp(-((x - mu) ** 2) / (2 * sigma * sigma));
}

/** Dhaka-centric demand curve: morning + evening peaks, Friday lull, late-night drop. */
export function demandCurve(date: Date): number {
  const h = date.getHours() + date.getMinutes() / 60;
  const dow = date.getDay(); // 5 = Friday, 6 = Saturday
  const weekend = dow === 5 || dow === 6;
  const morning = gauss(h, 9.1, 1.45) * (weekend ? 0.42 : 1);
  const evening = gauss(h, 18.9, 1.95) * (weekend ? 0.68 : 1);
  const midday = gauss(h, 13.2, 1.7) * 0.34 * (weekend ? 0.9 : 1);
  let base = 0.14 + 0.66 * morning + 0.74 * evening + 0.3 * midday;
  if (dow === 5 && h >= 12 && h < 14.5) base *= 0.74; // Friday prayer lull
  if (h >= 23.5 || h < 4.5) base *= 0.5;
  return clamp(base, 0.07, 0.98);
}

const cache = new Map<string, EdgePrediction>();

function bucketOf(date: Date): number {
  return Math.floor(date.getTime() / (15 * 60 * 1000));
}

export function predictEdge(
  edge: RoadEdge,
  at: Date = new Date(),
  horizon: Horizon = 15,
): EdgePrediction {
  const atFuture = new Date(at.getTime() + horizon * 60 * 1000);
  const bucket = bucketOf(atFuture);
  const key = `${edge.id}|${bucket}|${horizon}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const seed = hashString(`${edge.id}|${bucket}`);
  const jitter = 0.84 + rng(seed)() * 0.34;
  const anomalous = rng(seed ^ 0x9e3779b9)() < 0.035;
  const demand = demandCurve(atFuture);
  let congestion = demand * CLASS_FACTOR[edge.cls] * REGION_FACTOR[edge.regionId] * jitter;
  if (edge.intercity) congestion *= 0.85;
  if (anomalous) congestion += 0.17;
  congestion = clamp(congestion, 0.04, 0.98);

  const free = edge.cls === 'expressway' ? 68 : edge.cls === 'highway' ? 56 : edge.cls === 'arterial' ? 38 : edge.cls === 'collector' ? 27 : edge.cls === 'narrow' ? 11 : 19;
  const speedKmh = Math.max(4, free * (1 - 0.72 * congestion));

  const horizonPenalty = (horizon / 240) * 0.3;
  const stability = rng(seed ^ 0x85ebca6b)() * 0.05;
  const confidence = clamp(0.96 - horizonPenalty - stability, 0.54, 0.97);

  const pred: EdgePrediction = {
    edgeId: edge.id,
    congestion,
    speedKmh,
    confidence: Math.round(confidence * 100) / 100,
    anomaly: anomalous,
    level: levelFor(congestion),
  };
  if (cache.size > 9000) cache.clear();
  cache.set(key, pred);
  return pred;
}

export function predictAll(
  graph: RoadGraph,
  now: Date,
  horizon: Horizon,
  regionId?: RegionId,
): Record<string, EdgePrediction> {
  const out: Record<string, EdgePrediction> = {};
  for (const edge of Object.values(graph.edges)) {
    if (regionId && edge.regionId !== regionId && !edge.intercity) continue;
    out[edge.id] = predictEdge(edge, now, horizon);
  }
  return out;
}

export function averageCongestion(preds: Record<string, EdgePrediction>): number {
  const list = Object.values(preds);
  if (!list.length) return 0;
  return list.reduce((s, p) => s + p.congestion, 0) / list.length;
}

export interface Bottleneck {
  edge: RoadEdge;
  prediction: EdgePrediction;
  score: number;
  reason: string;
}

export function bottlenecks(
  graph: RoadGraph,
  regionId: RegionId,
  now: Date,
  horizon: Horizon,
  limit = 5,
): Bottleneck[] {
  const preds = predictAll(graph, now, horizon, regionId);
  const items = Object.values(graph.edges)
    .filter((e) => e.regionId === regionId && preds[e.id])
    .map((edge) => {
      const prediction = preds[edge.id];
      const centrality = Math.min(1.6, (graph.nodes[edge.from].degree + graph.nodes[edge.to].degree) / 8);
      const score = prediction.congestion * centrality + (prediction.anomaly ? 0.12 : 0);
      return {
        edge,
        prediction,
        score,
        reason: prediction.anomaly
          ? 'Unusual pattern detected against this hour’s baseline'
          : `${prediction.level === 'severe' ? 'Severe' : 'Heavy'} load on a ${edge.cls} corridor`,
      };
    })
    .sort((a, b) => b.score - a.score);
  return items.slice(0, limit);
}

export interface RiskSpot {
  node: RoadNode;
  score: number;
  congestion: number;
  reason: string;
}

export function accidentProneConditions(
  graph: RoadGraph,
  regionId: RegionId,
  now: Date,
  horizon: Horizon,
  limit = 3,
): RiskSpot[] {
  const preds = predictAll(graph, now, horizon, regionId);
  const spots: RiskSpot[] = [];
  for (const node of Object.values(graph.nodes)) {
    if (node.regionId !== regionId || node.degree < 3) continue;
    const links = graph.adjacency[node.id] ?? [];
    let total = 0;
    let count = 0;
    let major = 0;
    for (const link of links) {
      const edge = graph.edges[link.edgeId];
      if (!preds[edge.id]) continue;
      total += preds[edge.id].congestion;
      count++;
      if (edge.cls === 'arterial' || edge.cls === 'highway' || edge.cls === 'expressway') major++;
    }
    if (!count) continue;
    const congestion = total / count;
    const score = congestion * (1 + node.degree / 10) + major * 0.06;
    if (congestion > 0.55) {
      spots.push({
        node,
        score,
        congestion,
        reason:
          major >= 2
            ? 'High-conflict junction where major corridors meet under heavy load'
            : 'Dense junction with sustained congestion and weaving traffic',
      });
    }
  }
  return spots.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface Anomaly {
  edge: RoadEdge;
  prediction: EdgePrediction;
}

export function unusualPatterns(
  graph: RoadGraph,
  regionId: RegionId,
  now: Date,
  horizon: Horizon,
  limit = 4,
): Anomaly[] {
  const preds = predictAll(graph, now, horizon, regionId);
  return Object.values(graph.edges)
    .filter((e) => e.regionId === regionId && preds[e.id]?.anomaly)
    .map((edge) => ({ edge, prediction: preds[edge.id] }))
    .sort((a, b) => b.prediction.congestion - a.prediction.congestion)
    .slice(0, limit);
}

export function hourTrend(regionId: RegionId, dayOffset = 0): { hour: number; demand: number; label: string }[] {
  const base = new Date();
  base.setDate(base.getDate() + dayOffset);
  const out: { hour: number; demand: number; label: string }[] = [];
  for (let h = 0; h < 24; h++) {
    const d = new Date(base);
    d.setHours(h, 0, 0, 0);
    const demand = demandCurve(d);
    out.push({ hour: h, demand: Math.round(demand * 100), label: `${h}:00` });
  }
  return out;
}

export function regionCongestionNow(graph: RoadGraph, regionId: RegionId, now: Date, horizon: Horizon) {
  const preds = predictAll(graph, now, horizon, regionId);
  let sum = 0;
  let weight = 0;
  let speedSum = 0;
  for (const edge of Object.values(graph.edges)) {
    if (edge.regionId !== regionId && !edge.intercity) continue;
    const p = preds[edge.id];
    if (!p) continue;
    sum += p.congestion * edge.length;
    speedSum += p.speedKmh * edge.length;
    weight += edge.length;
  }
  return {
    congestion: weight ? sum / weight : 0,
    avgSpeed: weight ? speedSum / weight : 0,
    edges: Object.keys(preds).length,
  };
}

export function incidentStats(incidents: Incident[], regionId: RegionId) {
  const inRegion = incidents.filter((i) => i.regionId === regionId && i.status !== 'resolved' && i.status !== 'rejected');
  const byCategory: Record<string, number> = {};
  for (const i of inRegion) byCategory[i.category] = (byCategory[i.category] ?? 0) + 1;
  return { total: inRegion.length, byCategory };
}

export function confidenceLabel(confidence: number): string {
  if (confidence >= 0.85) return 'High confidence';
  if (confidence >= 0.7) return 'Moderate confidence';
  return 'Low confidence';
}

export const HORIZONS: Horizon[] = [15, 30, 60, 180];

export function seedNoise(text: string): number {
  return seededUnit(text);
}
