import type { Region, RegionId, WeatherSnapshot } from './types';
import { formatClock } from './geo';

const WMO: Record<number, { en: string; bn: string }> = {
  0: { en: 'Clear sky', bn: 'পরিষ্কার আকাশ' },
  1: { en: 'Mainly clear', bn: 'প্রায় পরিষ্কার' },
  2: { en: 'Partly cloudy', bn: 'আংশিক মেঘলা' },
  3: { en: 'Overcast', bn: 'মেঘাচ্ছন্ন' },
  45: { en: 'Fog', bn: 'কুয়াশা' },
  48: { en: 'Freezing fog', bn: 'হিমশীতল কুয়াশা' },
  51: { en: 'Light drizzle', bn: 'হালকা গুঁড়ি বৃষ্টি' },
  53: { en: 'Drizzle', bn: 'গুঁড়ি বৃষ্টি' },
  55: { en: 'Heavy drizzle', bn: 'ভারী গুঁড়ি বৃষ্টি' },
  61: { en: 'Light rain', bn: 'হালকা বৃষ্টি' },
  63: { en: 'Rain', bn: 'বৃষ্টি' },
  65: { en: 'Heavy rain', bn: 'ভারী বৃষ্টি' },
  71: { en: 'Light snow', bn: 'হালকা তুষার' },
  73: { en: 'Snow', bn: 'তুষার' },
  75: { en: 'Heavy snow', bn: 'ভারী তুষার' },
  80: { en: 'Rain showers', bn: 'বৃষ্টির ঝাপটা' },
  81: { en: 'Heavy showers', bn: 'ভারী বৃষ্টির ঝাপটা' },
  82: { en: 'Violent showers', bn: 'প্রচণ্ড ঝাপটা' },
  95: { en: 'Thunderstorm', bn: 'বজ্রঝড়' },
  96: { en: 'Thunderstorm with hail', bn: 'শিলাসহ বজ্রঝড়' },
  99: { en: 'Severe thunderstorm', bn: 'প্রচণ্ড বজ্রঝড়' },
};

function condition(code: number): { en: string; bn: string } {
  return WMO[code] ?? { en: 'Mixed conditions', bn: 'মিশ্র আবহাওয়া' };
}

const REGION_FLOOD_SENSITIVITY: Record<RegionId, number> = {
  dhaka: 0.2,
  chattogram: 0.15,
  gazipur: 0.05,
  savar: 0.02,
};

export function floodRiskFor(rainMm: number, probability: number, regionId: RegionId): WeatherSnapshot['floodRisk'] {
  const sensitive = REGION_FLOOD_SENSITIVITY[regionId] ?? 0;
  const score = rainMm * 0.7 + (probability / 100) * 2 + sensitive;
  if (score >= 4.4) return 'high';
  if (score >= 1.8) return 'moderate';
  return 'low';
}

function simulatedWeather(region: Region): WeatherSnapshot {
  const now = new Date();
  const month = now.getMonth();
  const monsoon = month >= 4 && month <= 8;
  const temp = monsoon ? 29.5 : 23.5;
  const rain = monsoon ? 2.4 : 0;
  return {
    tempC: temp,
    rainMm: rain,
    probability: monsoon ? 65 : 8,
    windKph: 11,
    code: monsoon ? 61 : 1,
    condition: monsoon ? 'Light rain' : 'Mainly clear',
    conditionBn: monsoon ? 'হালকা বৃষ্টি' : 'প্রায় পরিষ্কার',
    source: 'simulated',
    fetchedAt: now.getTime(),
    floodRisk: floodRiskFor(rain, monsoon ? 65 : 8, region.id),
    locationName: region.name,
  };
}

export async function fetchWeather(region: Region, signal?: AbortSignal): Promise<WeatherSnapshot> {
  const [lng, lat] = region.center;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    '&current=temperature_2m,precipitation,weather_code,wind_speed_10m,relative_humidity_2m' +
    '&hourly=precipitation_probability&forecast_hours=6&timezone=auto';
  try {
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`Weather request failed: ${res.status}`);
    const data = await res.json();
    const current = data?.current;
    const probs: number[] = data?.hourly?.precipitation_probability ?? [];
    const probability = probs.length ? Math.max(...probs.slice(0, 4)) : 0;
    const rain = Number(current?.precipitation ?? 0);
    const code = Number(current?.weather_code ?? 0);
    const cond = condition(code);
    return {
      tempC: Number(current?.temperature_2m ?? 0),
      rainMm: rain,
      probability,
      windKph: Number(current?.wind_speed_10m ?? 0),
      code,
      condition: cond.en,
      conditionBn: cond.bn,
      source: 'Open-Meteo',
      fetchedAt: Date.now(),
      floodRisk: floodRiskFor(rain, probability, region.id),
      locationName: region.name,
    };
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    return simulatedWeather(region);
  }
}

export function weatherAgeLabel(snapshot: WeatherSnapshot): string {
  const min = Math.max(0, Math.round((Date.now() - snapshot.fetchedAt) / 60000));
  if (snapshot.source === 'simulated') return 'Simulated weather · no live feed';
  return min < 1 ? `Live · updated ${formatClock(snapshot.fetchedAt)}` : `Live · ${min} min ago · ${formatClock(snapshot.fetchedAt)}`;
}
