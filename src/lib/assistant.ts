import type {
  AssistantMessage,
  Horizon,
  Incident,
  Place,
  RegionId,
  RoadGraph,
  RoutePlan,
  VehicleProfile,
  WeatherSnapshot,
} from './types';
import { REGION_MAP, PLACES } from './regions';
import { formatDistance, formatDuration, formatClock } from './geo';
import {
  averageCongestion,
  bottlenecks,
  MODEL_SOURCE,
  MODEL_VERSION,
  predictAll,
  unusualPatterns,
} from './traffic';
import { routeOptions } from './graph';
import { INCIDENT_META } from './incidents';
import { weatherAgeLabel } from './weather';

export interface AssistantContext {
  regionId: RegionId;
  graph: RoadGraph;
  incidents: Incident[];
  weather: WeatherSnapshot | null;
  origin: Place | null;
  destination: Place | null;
  routes: RoutePlan[];
  profile: VehicleProfile;
  now: Date;
  horizon: Horizon;
  lang: 'en' | 'bn';
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();

function findPlace(query: string, regionId: RegionId): Place | null {
  const q = norm(query);
  let best: Place | null = null;
  let bestLen = 0;
  for (const p of PLACES) {
    const names = [p.name, p.nameBn ?? ''].map(norm).filter(Boolean);
    for (const name of names) {
      if (name.length < 3) continue;
      if (q.includes(name) && name.length > bestLen) {
        best = p;
        bestLen = name.length;
      }
    }
  }
  if (best) return best;
  // Loose token match within the active region.
  const tokens = q.split(' ').filter((t) => t.length > 3);
  const regional = PLACES.filter((p) => p.regionId === regionId);
  for (const p of regional) {
    const name = norm(p.name);
    if (tokens.some((t) => name.includes(t))) return p;
  }
  return null;
}

function categoryFrom(query: string): Place['category'] | null {
  const q = query.toLowerCase();
  if (/hospital|clinic|health|হাসপাতাল|চিকিৎসা/.test(q)) return 'health';
  if (/food|restaurant|eat|খাবার|রেস্টুরেন্ট/.test(q)) return 'food';
  if (/market|shop|bazar|বাজার|মার্কেট/.test(q)) return 'market';
  if (/park|lake|beach|পার্ক|লেক/.test(q)) return 'park';
  if (/school|university|college|education|বিশ্ববিদ্যালয়|স্কুল/.test(q)) return 'education';
  if (/station|terminal|airport|bus|rail|স্টেশন|বিমানবন্দর/.test(q)) return 'transport';
  return null;
}

function routeSummary(routes: RoutePlan[], profile: VehicleProfile): string {
  const available = routes.filter((r) => r.available);
  if (!available.length) return '';
  const best = available.find((r) => r.mode === 'traffic') ?? available[0];
  const fastest = available.reduce((a, b) => (a.duration <= b.duration ? a : b));
  const arrival = new Date(Date.now() + fastest.duration * 1000);
  return `${formatDistance(fastest.distance)} · about ${formatDuration(fastest.duration)} at current conditions, arriving around ${formatClock(arrival.getTime())}. ${available.length} options${profile === 'car' ? ', including a traffic-aware and a weather-aware route' : ', restricted to rickshaw-permitted streets'}.`;
}

function bnRouteSummary(routes: RoutePlan[], profile: VehicleProfile): string {
  const available = routes.filter((r) => r.available);
  if (!available.length) return '';
  const fastest = available.reduce((a, b) => (a.duration <= b.duration ? a : b));
  return `${formatDistance(fastest.distance)} · প্রায় ${formatDuration(fastest.duration)}, ${available.length}টি বিকল্প পথ আছে${profile === 'car' ? ' (ট্রাফিক ও আবহাওয়া-সচেতন পথসহ)' : ' (শুধু রিকশা অনুমোদিত সড়ক)'}।`;
}

function make(
  text: string,
  bn: string,
  actions?: AssistantMessage['actions'],
  dataNote?: string,
): AssistantMessage {
  return {
    id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    role: 'assistant',
    text,
    bn,
    actions,
    dataNote,
    createdAt: Date.now(),
  };
}

export function seedAssistant(): AssistantMessage {
  return make(
    'Assalamu alaikum — I’m TrafficMind, your TRAFFICMIND AI guide. Ask me about routes, traffic, rickshaw restrictions, incidents or the weather. I only answer from TRAFFICMIND AI’s local map graph and prediction model.',
    'আসসালামু আলাইকুম — আমি চলো, আপনার TRAFFICMIND AI সহায়ক। পথ, ট্রাফিক, রিকশা, দুর্ঘটনা বা আবহাওয়া সম্পর্কে জিজ্ঞেস করুন। আমি শুধু TRAFFICMIND AI-এর লোকাল ম্যাপ ও পূর্বাভাস মডেলের তথ্য ব্যবহার করি।',
    undefined,
    'Assistant runs on-device and is grounded in app data only.',
  );
}

export function answerAssistant(rawQuery: string, ctx: AssistantContext): AssistantMessage {
  const query = rawQuery.trim();
  const q = query.toLowerCase();
  if (!query) return seedAssistant();

  const region = REGION_MAP[ctx.regionId];
  const isRickshawAsk = /rickshaw|রিকশা|pedal|ev rick|রিকশায়/.test(q);
  const profile: VehicleProfile = isRickshawAsk ? 'rickshaw' : ctx.profile;
  const matched = findPlace(query, ctx.regionId);

  if (/^(hi|hello|hey|salam|assalam|হাই|হ্যালো|সালাম)/.test(q)) {
    return make(
      'Hello! I can compare routes, explain congestion predictions, check rickshaw access, find nearby places and summarise verified incidents. What are you planning?',
      'হ্যালো! আমি পথ তুলনা, যানজট পূর্বাভাস, রিকশা অ্যাক্সেস, কাছের জায়গা ও যাচাইকৃত ঘটনা জানাতে পারি। কী পরিকল্পনা করছেন?',
    );
  }

  if (/help|সাহায্য|কি করতে/.test(q)) {
    return make(
      'Try: “route to Gulshan 2”, “rickshaw to New Market”, “how is traffic now?”, “weather near Savar”, or “nearby hospital”. I answer in English or Bengali and never invent data I do not have.',
      'চেষ্টা করুন: “গুলশান ২ যাব কীভাবে”, “নিউ মার্কেটে রিকশা”, “এখন ট্রাফিক কেমন?”, “সাভারে আবহাওয়া”, বা “কাছের হাসপাতাল”। আমি বাংলা বা ইংরেজিতে উত্তর দিই এবং অজানা তথ্য বানাই না।',
    );
  }

  if (/weather|rain|flood|আবহাওয়া|বৃষ্টি|জলাবদ্ধ|বন্যা/.test(q)) {
    if (!ctx.weather) {
      return make('Weather is still loading. I cannot confirm conditions yet.', 'আবহাওয়া লোড হচ্ছে। এখনো নিশ্চিত করতে পারছি না।');
    }
    const w = ctx.weather;
    return make(
      `${w.locationName}: ${w.condition}, ${Math.round(w.tempC)}°C, rain ${w.rainMm.toFixed(1)} mm (${w.probability}% chance in the next hours). Flood risk is ${w.floodRisk}. ${weatherAgeLabel(w)}. Use the weather-aware route to avoid flood-prone lanes.`,
      `${w.locationName}: ${w.conditionBn}, ${Math.round(w.tempC)}°C, বৃষ্টি ${w.rainMm.toFixed(1)} মিমি (আগামী কয়েক ঘণ্টায় ${w.probability}% সম্ভাবনা)। জলাবদ্ধতার ঝুঁকি ${w.floodRisk === 'high' ? 'উচ্চ' : w.floodRisk === 'moderate' ? 'মাঝারি' : 'কম'}। ${weatherAgeLabel(w)}। জলাবদ্ধ রাস্তা এড়াতে আবহাওয়া-সচেতন পথ ব্যবহার করুন।`,
      [{ label: 'Open weather-aware route', kind: 'view', value: 'navigate' }],
      `Source: ${w.source}${w.source === 'simulated' ? ' (no live feed available)' : ''}.`,
    );
  }

  if (/traffic|jam|congest|ট্রাফিক|জ্যাম|যানজট/.test(q)) {
    const preds = predictAll(ctx.graph, ctx.now, ctx.horizon, ctx.regionId);
    const avg = averageCongestion(preds);
    const worst = bottlenecks(ctx.graph, ctx.regionId, ctx.now, ctx.horizon, 2);
    const anomalies = unusualPatterns(ctx.graph, ctx.regionId, ctx.now, ctx.horizon, 2);
    const level = avg >= 0.7 ? 'heavy' : avg >= 0.45 ? 'moderate' : 'light';
    const worstText = worst.length
      ? ` Tightest spot: ${worst[0].edge.name} (${Math.round(worst[0].prediction.congestion * 100)}% load, ${Math.round(worst[0].prediction.confidence * 100)}% confidence).`
      : '';
    const anomalyText = anomalies.length ? ` ${anomalies.length} unusual pattern${anomalies.length > 1 ? 's' : ''} detected.` : '';
    return make(
      `${region.name} is at ${level} predicted congestion for the next ${ctx.horizon} minutes (average load ${Math.round(avg * 100)}%).${worstText}${anomalyText}`,
      `${region.nameBn}-এ আগামী ${ctx.horizon} মিনিটে ${level === 'heavy' ? 'ভারী' : level === 'moderate' ? 'মাঝারি' : 'হালকা'} যানজটের পূর্বাভাস (গড় লোড ${Math.round(avg * 100)}%)।${worst.length ? ` সবচেয়ে বেশি চাপ ${worst[0].edge.name}-এ।` : ''}`,
      [{ label: 'See prediction details', kind: 'view', value: 'traffic' }],
      `${MODEL_SOURCE} ${MODEL_VERSION} — simulated, not a live traffic feed.`,
    );
  }

  if (/incident|accident|closed|blocked|দুর্ঘটনা|বন্ধ|অবরুদ্ধ/.test(q)) {
    const active = ctx.incidents.filter(
      (i) => i.status !== 'resolved' && i.status !== 'rejected' && i.regionId === ctx.regionId,
    );
    if (!active.length) {
      return make(
        `No active incidents are reported in ${region.name} right now. If you see one, submit a report and the community can confirm it.`,
        `${region.nameBn}-এ এখন কোনো সক্রিয় ঘটনা রিপোর্ট হয়নি। কিছু দেখলে রিপোর্ট করুন, কমিউনিটি যাচাই করবে।`,
        [{ label: 'Report an incident', kind: 'report', value: 'new' }],
        'Incidents shown here are community reports, not an official traffic authority feed.',
      );
    }
    const lines = active
      .slice(0, 3)
      .map((i) => `${INCIDENT_META[i.category].label}${i.roadName ? ` on ${i.roadName}` : ''} — ${i.status === 'verified' ? 'admin verified' : i.status === 'community' ? 'community confirmed' : 'pending'}`)
      .join('; ');
    return make(
      `${active.length} active report${active.length > 1 ? 's' : ''} in ${region.name}: ${lines}.`,
      `${region.nameBn}-এ ${active.length}টি সক্রিয় রিপোর্ট: ${active
        .slice(0, 3)
        .map((i) => INCIDENT_META[i.category].labelBn)
        .join(', ')}।`,
      [{ label: 'View incidents', kind: 'view', value: 'incidents' }],
      'Status reflects community/admin verification inside TRAFFICMIND AI.',
    );
  }

  if (matched) {
    if (/route|go to|take me|how do i get|যাব|যেতে|পথ|রুট|কিভাবে/.test(q) || isRickshawAsk || !/near|about|where|কোথায়|কাছের/.test(q)) {
      const origin = ctx.origin ?? PLACES.find((p) => p.regionId === ctx.regionId) ?? null;
      if (origin) {
        const routes = routeOptions(
          { graph: ctx.graph, now: ctx.now, horizon: ctx.horizon, incidents: ctx.incidents },
          origin,
          matched,
          profile,
          ['fastest', 'shortest', 'balanced', 'traffic', 'weather'],
        );
        const available = routes.filter((r) => r.available);
        if (!available.length) {
          return make(
            `I cannot build a ${profile === 'car' ? 'drivable' : 'rickshaw-accessible'} route from ${origin.name} to ${matched.name} in the current graph. ${profile !== 'car' ? 'Rickshaws are prohibited on highways and intercity roads; try a car route, or pick a closer destination.' : 'Try a destination inside a downloaded region.'}`,
            `${origin.name} থেকে ${matched.name}-এ ${profile === 'car' ? 'গাড়ির' : 'রিকশার'} পথ পাওয়া যায়নি। ${profile !== 'car' ? 'হাইওয়ে ও আন্তঃনগর সড়কে রিকশা নিষিদ্ধ।' : 'ডাউনলোড করা অঞ্চলের গন্তব্য বেছে নিন।'}`,
            undefined,
            'Routing uses the local TRAFFICMIND AI graph; it is not a live turn-by-turn service.',
          );
        }
        return make(
          `${matched.name} is in ${REGION_MAP[matched.regionId].name}. From ${origin.name}: ${routeSummary(routes, profile)}`,
          `${matched.name}, ${REGION_MAP[matched.regionId].nameBn}-এ। ${origin.name} থেকে: ${bnRouteSummary(routes, profile)}`,
          [
            { label: 'Set as destination', kind: 'destination', value: matched.id },
            { label: 'Open navigation', kind: 'view', value: 'navigate' },
          ],
          `Simulated traffic model ${MODEL_VERSION} + local road graph.${profile !== 'car' ? ' Rickshaw routing respects vehicle restrictions.' : ''}`,
        );
      }
    }
    return make(
      `${matched.name} is a ${matched.category} in ${REGION_MAP[matched.regionId].name}. ${matched.address ? `It sits at ${matched.address}.` : ''} I can only describe places inside TRAFFICMIND AI’s map data.`,
      `${matched.name} ${REGION_MAP[matched.regionId].nameBn}-এর একটি ${matched.category}। ${matched.address ? `ঠিকানা: ${matched.address}।` : ''} TRAFFICMIND AI-এর ম্যাপ ডেটার ভেতরের জায়গাগুলোই আমি জানি।`,
      [{ label: 'Set as destination', kind: 'destination', value: matched.id }],
    );
  }

  if (/near|nearby|কাছের|আশেপাশে/.test(q)) {
    const cat = categoryFrom(query);
    const candidates = PLACES.filter((p) => p.regionId === ctx.regionId && (!cat || p.category === cat));
    if (!candidates.length) {
      return make(
        `I have no ${cat ?? 'matching'} places stored for ${region.name} in my local dataset.`,
        `${region.nameBn}-এ আমার লোকাল ডেটায় এমন কোনো জায়গা নেই।`,
      );
    }
    const origin = ctx.origin;
    const sorted = origin
      ? [...candidates].sort(
          (a, b) =>
            Math.hypot(a.lat - origin.lat, a.lng - origin.lng) -
            Math.hypot(b.lat - origin.lat, b.lng - origin.lng),
        )
      : candidates;
    const top = sorted.slice(0, 3);
    return make(
      `Nearby ${cat ?? 'places'} in ${region.name}: ${top.map((p) => p.name).join(', ')}. Ask me to route to any of them.`,
      `${region.nameBn}-এ কাছের ${cat ?? 'জায়গা'}: ${top.map((p) => p.nameBn ?? p.name).join(', ')}। যেকোনোটিতে পথ বলতে পারেন।`,
      top.map((p) => ({ label: `Route to ${p.name}`, kind: 'destination', value: p.id })),
    );
  }

  return make(
    `I could not find “${query}” in TRAFFICMIND AI’s data. I can help with places in ${REGION_MAP[ctx.regionId].name}, routes, traffic predictions, rickshaw access, incidents and weather — but I will not invent locations or live traffic.`,
    `“${query}” TRAFFICMIND AI-এর ডেটায় পাওয়া যায়নি। আমি ${region.nameBn}-এর জায়গা, পথ, যানজট পূর্বাভাস, রিকশা, ঘটনা ও আবহাওয়া নিয়ে সাহায্য করতে পারি — তবে তথ্য বানাই না।`,
    undefined,
    'Grounded answers only: local graph, simulated predictions, reported incidents and weather feed.',
  );
}
