import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, MapPin, ArrowUpRight, Navigation2, X, CornerDownLeft } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import { PLACES, REGION_MAP, placeCategoryLabel } from '../lib/regions';
import { haversine, formatDistance } from '../lib/geo';
import type { Place } from '../lib/types';

export default function SearchBar({ variant = 'desktop' }: { variant?: 'desktop' | 'mobile' }) {
  const { origin, setDestination, setOrigin, regionId, savedPlaces, setView, pushToast } = useApp();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const combined = useMemo(() => {
    const extra = savedPlaces.filter((s) => !PLACES.some((p) => p.id === s.id));
    return [...extra, ...PLACES];
  }, [savedPlaces]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return combined
        .filter((p) => p.regionId === regionId)
        .slice(0, 5);
    }
    return combined
      .map((p) => {
        const hay = `${p.name} ${p.nameBn ?? ''} ${p.address ?? ''} ${REGION_MAP[p.regionId].name} ${p.category}`.toLowerCase();
        const idx = hay.indexOf(q);
        let score = idx === -1 ? 0 : 100 - Math.min(idx, 60);
        if (p.name.toLowerCase().startsWith(q)) score += 40;
        if (p.regionId === regionId) score += 12;
        if (p.id.startsWith('place-') === false) score += 5; // saved places slightly first
        return { p, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 7)
      .map((r) => r.p);
  }, [query, combined, regionId]);

  const choose = (place: Place, asOrigin = false) => {
    if (asOrigin) {
      setOrigin({ ...place, name: `${place.name} (start)` });
      pushToast('info', 'Starting point updated', place.name);
    } else {
      setDestination(place);
      setView('navigate');
    }
    setQuery('');
    setOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div ref={wrapRef} className="relative w-full" style={{ maxWidth: variant === 'desktop' ? 460 : undefined }}>
      <div
        className={`glass flex items-center gap-2.5 rounded-2xl shadow-float ${
          variant === 'desktop' ? 'h-12 px-4' : 'h-11 px-3.5'
        }`}
      >
        <Search size={17} className="shrink-0 text-muted" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) choose(results[0]);
            if (e.key === 'Escape') {
              setOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder={variant === 'desktop' ? 'Search Dhaka, Savar, Gazipur, Chattogram…' : 'Where to?'}
          aria-label="Search destinations"
          className="hide-caret min-w-0 flex-1 bg-transparent text-[13px] font-medium text-fg outline-none placeholder:text-muted/70"
        />
        {query ? (
          <button onClick={() => setQuery('')} className="text-muted hover:text-fg" aria-label="Clear search">
            <X size={15} />
          </button>
        ) : (
          <kbd className="hidden rounded-md border border-line bg-elevated px-1.5 py-0.5 text-[9.5px] font-semibold text-muted md:block">
            ⌘K
          </kbd>
        )}
      </div>

      {open && (
        <div className="glass absolute left-0 right-0 top-[calc(100%+8px)] z-40 max-h-[min(420px,60dvh)] overflow-y-auto rounded-2xl p-1.5 shadow-float scroll-thin animate-fade-up">
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
            <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-muted">
              {query ? 'Matches' : 'Popular in'} {query ? '' : REGION_MAP[regionId].name}
            </span>
            <span className="text-[9.5px] text-muted/70">Road-graph places</span>
          </div>
          {results.length === 0 && (
            <div className="px-3 py-5 text-center text-[11.5px] text-muted">
              No place found in the local graph. Try “Gulshan”, “Agrabad” or tap the map to drop a pin.
            </div>
          )}
          {results.map((place) => {
            const dist = haversine(origin, place);
            const sameRegion = place.regionId === regionId;
            return (
              <div
                key={place.id}
                className="group flex items-center gap-2.5 rounded-xl px-2.5 py-2 transition hover:bg-elevated"
              >
                <button
                  onClick={() => choose(place)}
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line bg-elevated text-muted">
                    <MapPin size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[12.5px] font-semibold text-fg">{place.name}</span>
                      {!sameRegion && (
                        <span className="shrink-0 rounded bg-line/60 px-1 py-0.5 text-[8.5px] font-semibold uppercase tracking-wide text-muted">
                          {REGION_MAP[place.regionId].name}
                        </span>
                      )}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-muted">
                      <span className="capitalize">{placeCategoryLabel(place.category)}</span>
                      <span className="h-0.5 w-0.5 rounded-full bg-muted/60" />
                      {formatDistance(dist)} away
                    </span>
                  </span>
                </button>
                <button
                  onClick={() => choose(place, true)}
                  title="Set as starting point"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted opacity-60 transition hover:bg-bg hover:text-fg group-hover:opacity-100"
                >
                  <ArrowUpRight size={13} />
                </button>
                <button
                  onClick={() => choose(place)}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-accentSoft text-accent"
                  title="Navigate here"
                >
                  <Navigation2 size={13} />
                </button>
              </div>
            );
          })}
          <div className="mx-1 mt-1 flex items-center gap-2 rounded-xl border border-dashed border-line px-2.5 py-2 text-[10px] text-muted">
            <CornerDownLeft size={11} />
            Tip: tap anywhere on the map to drop a pin, or use the up-right arrow to set your start.
          </div>
        </div>
      )}
    </div>
  );
}
