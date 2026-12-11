import { Volume2, X, Play, Square, Bike, Navigation2, Milestone } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { formatDistance, formatDuration, formatClock } from '../lib/geo';
import { PROFILE_LABEL } from '../lib/labels';
import { BarMeter } from './ui';

export default function DriverMode() {
  const {
    driverMode,
    setDriverMode,
    selectedRoute,
    destination,
    graph,
    drive,
    startDrive,
    stopDrive,
    profile,
    rickshawType,
    pushToast,
  } = useApp();

  if (!driverMode) return null;

  const plan = selectedRoute;
  const progress = drive?.progress ?? 0;
  const remainingDistance = plan ? plan.distance * (1 - progress) : 0;
  const remainingTime = plan ? plan.duration * (1 - progress) : 0;

  let currentIndex = 0;
  if (plan) {
    const total = Math.max(1, plan.distance);
    let acc = 0;
    const target = total * progress;
    for (let i = 0; i < plan.edgeIds.length; i++) {
      acc += graph.edges[plan.edgeIds[i]]?.length ?? 0;
      if (acc >= target) {
        currentIndex = i;
        break;
      }
      currentIndex = i;
    }
  }

  const currentRoad = plan ? graph.edges[plan.edgeIds[currentIndex]]?.name : undefined;
  const nextRoad = plan ? graph.edges[plan.edgeIds[currentIndex + 1]]?.name : undefined;
  const nextTwo = plan
    ? plan.edgeIds
        .slice(currentIndex + 1, currentIndex + 4)
        .map((id) => graph.edges[id]?.name)
        .filter(Boolean)
    : [];

  const speak = () => {
    if (!currentRoad) return;
    try {
      const text = `Continue on ${currentRoad}${nextRoad ? `. Then ${nextRoad}` : ''}. ${formatDistance(remainingDistance)} remaining.`;
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      window.speechSynthesis?.cancel();
      window.speechSynthesis?.speak(utterance);
    } catch {
      pushToast('warn', 'Voice unavailable', 'Speech synthesis is blocked in this browser.');
    }
  };

  return (
    <div className="fixed inset-0 z-[78] flex flex-col bg-[#101114] text-white">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 safe-bottom">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#FF7A1A] text-[#101114]">
            <Bike size={17} />
          </span>
          <div>
            <div className="font-display text-[14px] font-bold tracking-[0.12em]">TRAFFICMIND AI DRIVER</div>
            <div className="text-[10px] text-white/50">
              {rickshawType === 'pedal' ? 'Pedal rickshaw' : 'Electric rickshaw'} · passenger mode available
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={speak}
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 text-white/80 transition hover:bg-white/10"
            aria-label="Read instruction aloud"
            title="Read aloud"
          >
            <Volume2 size={17} />
          </button>
          <button
            onClick={() => setDriverMode(false)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-white/15 text-white/80 transition hover:bg-white/10"
            aria-label="Exit driver mode"
            title="Exit driver mode"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="scroll-thin flex-1 overflow-y-auto px-4 py-5">
        {!plan || !destination ? (
          <div className="grid h-full place-content-center gap-3 text-center">
            <Navigation2 size={30} className="mx-auto text-[#FF7A1A]" />
            <div className="text-[18px] font-semibold">No route selected</div>
            <p className="mx-auto max-w-[280px] text-[12px] leading-relaxed text-white/50">
              Exit driver mode, choose a rickshaw-accessible destination, then reopen driver mode.
            </p>
            <button
              onClick={() => setDriverMode(false)}
              className="mx-auto mt-2 rounded-xl bg-[#FF7A1A] px-5 py-3 text-[13px] font-bold text-[#101114]"
            >
              Choose a route
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF9A3D]">Destination</span>
                <span className="rounded-full border border-white/15 px-2 py-0.5 text-[9px] font-semibold text-white/60">
                  {PROFILE_LABEL[profile]}
                </span>
              </div>
              <div className="mt-1 truncate font-display text-[20px] font-semibold">{destination.name}</div>
              <div className="mt-1 text-[10.5px] text-white/45">
                {formatDistance(remainingDistance)} remaining · ETA {formatClock(Date.now() + remainingTime * 1000)} ·{' '}
                {Math.round(plan.congestion * 100)}% predicted load
              </div>
            </div>

            <div className="rounded-2xl bg-[#FF7A1A] p-5 text-[#101114]">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] opacity-70">
                    {drive?.active ? 'Next instruction' : 'Ready to navigate'}
                  </div>
                  <div className="mt-1 font-display text-[26px] font-bold leading-tight">
                    {progress === 0 ? 'Head to' : 'Continue on'} {currentRoad ?? 'the route'}
                  </div>
                  {nextRoad && (
                    <div className="mt-1.5 text-[13px] font-semibold opacity-80">
                      Then {nextRoad}
                    </div>
                  )}
                </div>
                <Milestone size={30} className="shrink-0 opacity-70" />
              </div>
              <div className="mt-4 flex items-center justify-between text-[11px] font-semibold">
                <span>{Math.round(progress * 100)}% complete</span>
                <span>{formatDuration(remainingTime)} left</span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/20">
                <div
                  className="h-full rounded-full bg-[#101114] transition-all duration-700"
                  style={{ width: `${Math.max(3, progress * 100)}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[9px] uppercase tracking-wide text-white/40">Remaining</div>
                <div className="mt-1 font-display text-[22px] font-semibold">{formatDistance(remainingDistance)}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
                <div className="text-[9px] uppercase tracking-wide text-white/40">Rickshaw route</div>
                <div className="mt-1 font-display text-[22px] font-semibold capitalize">
                  {plan.mode.replace('-', ' ')}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
              <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-white/50">Next up</div>
              <ol className="space-y-2">
                {nextTwo.map((road, i) => (
                  <li key={`${road}-${i}`} className="flex items-center gap-2.5 text-[12.5px] text-white/80">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/20 text-[10px] font-bold text-white/60">
                      {i + 1}
                    </span>
                    {road}
                  </li>
                ))}
                {!nextTwo.length && <li className="text-[11.5px] text-white/50">Arrive at destination</li>}
              </ol>
            </div>

            {plan.warnings.length > 0 && (
              <div className="rounded-xl border border-[#FF9A3D]/25 bg-[#FF9A3D]/10 p-3 text-[10.5px] leading-relaxed text-[#FFD79B]">
                {plan.warnings[0]}
              </div>
            )}

            <div className="text-center text-[9.5px] text-white/35">
              Demo drive · simulated vehicle movement repositioned along the route. Not live GPS.
            </div>
          </div>
        )}
      </div>

      {plan && destination && (
        <div className="border-t border-white/10 px-4 pb-4 pt-3 safe-bottom">
          <div className="mx-auto flex max-w-2xl gap-2">
            {drive?.active ? (
              <button
                onClick={stopDrive}
                className="flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-white/10 text-[15px] font-bold text-white transition active:scale-[0.99]"
              >
                <Square size={18} /> End trip
              </button>
            ) : (
              <button
                onClick={startDrive}
                className="flex h-16 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#FF7A1A] text-[16px] font-extrabold text-[#101114] transition active:scale-[0.99]"
              >
                <Play size={20} /> {drive ? 'Resume demo drive' : 'Start navigation'}
              </button>
            )}
            <button
              onClick={() => setDriverMode(false)}
              className="h-16 rounded-2xl border border-white/15 px-4 text-[12px] font-semibold text-white/70"
            >
              Exit
            </button>
          </div>
          <div className="mx-auto mt-2 max-w-2xl text-center text-[9.5px] text-white/35">
            {drive ? `${formatDistance(remainingDistance)} remaining · ` : ''}
            Sharing is only active with explicit consent.
          </div>
        </div>
      )}
    </div>
  );
}
