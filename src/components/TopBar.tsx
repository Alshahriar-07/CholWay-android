import { MessageCircle, Moon, Sun, Activity } from 'lucide-react';
import { useApp } from '../state/AppProvider';
import SearchBar from './SearchBar';
import { Logo, Badge } from './ui';

export default function TopBar() {
  const { theme, toggleTheme, setAssistantOpen, weather, region, online } = useApp();

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-30 p-3 md:p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="pointer-events-auto w-full md:max-w-[460px]">
          <div className="mb-2 flex items-center justify-between md:hidden">
            <Logo compact size={30} />
            <div className="flex items-center gap-1.5">
              <Badge tone={online ? 'ok' : 'warn'} dot>
                {online ? 'Live' : 'Offline'}
              </Badge>
              <button
                onClick={toggleTheme}
                className="grid h-8 w-8 place-items-center rounded-full border border-line bg-surface/90 text-muted backdrop-blur"
                aria-label="Toggle theme"
              >
                {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
              </button>
              <button
                onClick={() => setAssistantOpen(true)}
                className="grid h-8 w-8 place-items-center rounded-full border border-accent/30 bg-accentSoft text-accent"
                aria-label="Open assistant"
              >
                <MessageCircle size={14} />
              </button>
            </div>
          </div>
          <SearchBar />
        </div>

        <div className="pointer-events-auto hidden shrink-0 items-center gap-1.5 md:flex">
          <div className="glass flex h-9 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-semibold text-muted">
            <span className={`h-1.5 w-1.5 rounded-full ${online ? 'bg-ok' : 'bg-warn'} ${online ? 'animate-pulse-soft' : ''}`} />
            {online ? 'Online' : 'Offline'} · {region.name}
          </div>
          <div className="glass hidden h-9 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-semibold text-muted lg:flex">
            <Activity size={12} className="text-accent" />
            Simulated traffic model
          </div>
          {weather && (
            <div className="glass hidden h-9 items-center gap-1.5 rounded-full px-3 text-[10.5px] font-semibold text-muted xl:flex">
              {Math.round(weather.tempC)}°C · {weather.condition}
              <span className={`h-1.5 w-1.5 rounded-full ${weather.source === 'simulated' ? 'bg-warn' : 'bg-ok'}`} />
            </div>
          )}
          <button
            onClick={() => setAssistantOpen(true)}
            className="glass grid h-9 w-9 place-items-center rounded-full text-accent transition hover:brightness-110"
            title="AI Assistant"
            aria-label="Open AI assistant"
          >
            <MessageCircle size={15} />
          </button>
          <button
            onClick={toggleTheme}
            className="glass grid h-9 w-9 place-items-center rounded-full text-muted transition hover:text-fg"
            title="Toggle theme"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </div>
    </div>
  );
}
