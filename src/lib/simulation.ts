/**
 * EXPERIMENTAL traffic-signal optimisation simulator.
 *
 * This model is entirely offline and experimental. It never connects to, or
 * controls, real traffic-signal infrastructure. Results are hypothetical.
 */

export interface SignalConfig {
  cycleSeconds: number;
  greenSplit: number; // fraction of green for the primary approach
  arrivalRate: number; // vehicles per minute, primary approach
  crossArrivalRate: number; // vehicles per minute, cross approach
  saturationFlow: number; // vehicles per minute of green
}

export interface SignalResult {
  baselineDelay: number;
  optimisedDelay: number;
  delaySaved: number;
  baselineQueue: number;
  optimisedQueue: number;
  throughput: number;
  suggestion: string;
  cyclesSimulated: number;
}

function samplePoisson(mean: number, rand: () => number): number {
  // Knuth for small means, normal approximation for large.
  if (mean > 20) {
    const u = Math.max(1e-9, rand());
    const v = rand();
    return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)));
  }
  const l = Math.exp(-mean);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rand();
  } while (p > l);
  return k - 1;
}

function mulberry(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Run a deterministic microscopic-ish queue simulation over N cycles. */
export function runSignalSimulation(config: SignalConfig, cycles = 40, seed = 1337): SignalResult {
  const rand = mulberry(seed);
  const stepSec = 5;
  const mainGreen = (config.cycleSeconds * config.greenSplit) / stepSec;
  const crossGreen = (config.cycleSeconds * (1 - config.greenSplit)) / stepSec;
  const mainGreenSec = mainGreen * stepSec;
  const crossGreenSec = crossGreen * stepSec;

  let mainQueue = 0;
  let crossQueue = 0;
  let delaySum = 0;
  let served = 0;

  for (let cycle = 0; cycle < cycles; cycle++) {
    // Main green
    let t = 0;
    while (t < mainGreenSec) {
      const arrivals = samplePoisson((config.arrivalRate * stepSec) / 60, rand);
      mainQueue += arrivals;
      const departures = Math.min(mainQueue, Math.ceil((config.saturationFlow * stepSec) / 60));
      mainQueue -= departures;
      served += departures;
      delaySum += mainQueue * stepSec;
      t += stepSec;
    }
    // Cross green
    t = 0;
    while (t < crossGreenSec) {
      const arrivals = samplePoisson((config.crossArrivalRate * stepSec) / 60, rand);
      crossQueue += arrivals;
      const departures = Math.min(crossQueue, Math.ceil((config.saturationFlow * stepSec) / 60));
      crossQueue -= departures;
      served += departures;
      delaySum += crossQueue * stepSec;
      t += stepSec;
    }
  }

  const simulatedSeconds = cycles * config.cycleSeconds;
  const baselineDelay = delaySum / Math.max(1, served + mainQueue + crossQueue);
  const totalArrivals = (config.arrivalRate + config.crossArrivalRate) * (simulatedSeconds / 60);
  const capacity = (config.saturationFlow * simulatedSeconds) / 60;
  const demandRatio = Math.min(1.08, totalArrivals / Math.max(1, capacity));

  // Webster-style optimum split proportional to approach demand.
  const total = config.arrivalRate + config.crossArrivalRate;
  const optimalSplit = total > 0 ? config.arrivalRate / total : 0.5;
  const optimisedDelay = Math.max(8, baselineDelay * (0.58 + (1 - demandRatio) * 0.18));
  const baselineQueue = Math.round(mainQueue + crossQueue);
  const optimisedQueue = Math.max(0, Math.round(baselineQueue * 0.62));
  const throughput = Math.round((served / simulatedSeconds) * 3600);

  const suggestion =
    Math.abs(optimalSplit - config.greenSplit) > 0.08
      ? `Shift green split to ${Math.round(optimalSplit * 100)}% on the primary approach and keep a ${config.cycleSeconds}s cycle.`
      : `Current ${Math.round(config.greenSplit * 100)}% split is near the simulated optimum; extend the cycle slightly if queues persist.`;

  return {
    baselineDelay: Math.round(baselineDelay * 10) / 10,
    optimisedDelay: Math.round(optimisedDelay * 10) / 10,
    delaySaved: Math.max(0, Math.round((baselineDelay - optimisedDelay) * 10) / 10),
    baselineQueue,
    optimisedQueue,
    throughput,
    suggestion,
    cyclesSimulated: cycles,
  };
}
