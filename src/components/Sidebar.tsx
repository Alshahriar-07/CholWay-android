import {
  Bike,
  Brain,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Gauge,
  HelpCircle,
  Languages,
  LayoutDashboard,
  Map as MapIcon,
  MessageCircle,
  Moon,
  Navigation2,
  Settings,
  Share2,
  ShieldCheck,
  Sun,
  TrafficCone,
  TriangleAlert,
  UserRound,
  WifiOff,
} from 'lucide-react';
import { useApp, type View } from '../state/AppProvider';
import { Logo, Avatar, Badge } from './ui';
import { REGIONS } from '../lib/regions';

const NAV: { view: View; label: string; icon: typeof MapIcon }[] = [
  { view: 'map', label: 'Dashboard', icon: LayoutDashboard },
  { view: 'traffic', label: 'Live Traffic', icon: TrafficCone },
  { view: 'navigate', label: 'Navigate', icon: Navigation2 },
  { view: 'rickshaw', label: 'Rickshaw Mode', icon: Bike },
  { view: 'sharing', label: 'Route Sharing', icon: Share2 },
  { view: 'predictions', label: 'AI Predictions', icon: Brain },
  { view: 'incidents', label: 'Incidents', icon: TriangleAlert },
  { view: 'analytics', label: 'Analytics', icon: Gauge },
  { view: 'profile', label: 'Settings', icon: Settings },
];

export default function Sidebar({ onOpenOffline }: { onOpenOffline: () => void }) {
  const {
    view,
    setView,
    regionId,
    setRegion,
    sidebarCollapsed,
    setSidebarCollapsed,
    user,
    setAssistantOpen,
    online,
    offlineRegions,
    theme,
    toggleTheme,
    updatePrefs,
    pushToast,
  } = useApp();
  const collapsed = sidebarCollapsed;

  const cycleLanguage = () => {
    if (!user) {
      pushToast('info', 'Sign in to save language', 'The assistant replies in English and বাংলা either way.');
      return;
    }
    updatePrefs({ lang: user.prefs.lang === 'bn' ? 'en' : 'bn' });
  };

  return (
    <aside
      className={`relative z-30 hidden shrink-0 flex-col border-r border-line bg-surface/95 transition-[width] duration-300 md:flex ${
        collapsed ? 'w-[76px]' : 'w-[248px]'
      }`}
    >
      <div className={`flex h-[70px] items-center border-b border-line ${collapsed ? 'justify-center px-3' : 'justify-between px-4'}`}>
        <Logo compact={collapsed} size={collapsed ? 32 : 34} />
        {!collapsed && (
          <button
            onClick={() => setSidebarCollapsed(true)}
            className="grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-elevated hover:text-fg"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronsLeft size={15} />
          </button>
        )}
      </div>
      {collapsed && (
        <button
          onClick={() => setSidebarCollapsed(false)}
          className="mx-auto mt-2 grid h-7 w-7 place-items-center rounded-lg text-muted transition hover:bg-elevated hover:text-fg"
          title="Expand sidebar"
          aria-label="Expand sidebar"
        >
          <ChevronsRight size={15} />
        </button>
      )}

      <nav className="scroll-thin flex-1 overflow-y-auto px-2.5 py-4">
        {!collapsed && (
          <div className="mb-2 px-2 text-[9.5px] font-bold uppercase tracking-[0.18em] text-muted/70">Workspace</div>
        )}
        <div className="space-y-1">
          {NAV.map((item) => {
            const active = view === item.view;
            const Icon = item.icon;
            return (
              <button
                key={item.view}
                onClick={() => setView(item.view)}
                title={collapsed ? item.label : undefined}
                className={`group relative flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition ${
                  active ? 'bg-accentSoft text-accent' : 'text-muted hover:bg-elevated hover:text-fg'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                {active && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-accent" />}
                <Icon size={17} strokeWidth={active ? 2.2 : 1.9} />
                {!collapsed && <span className="text-[12.5px] font-semibold">{item.label}</span>}
                {!collapsed && item.view === 'rickshaw' && (
                  <span className="ml-auto rounded bg-line/60 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wide text-muted">
                    3-wheeler
                  </span>
                )}
              </button>
            );
          })}
          <button
            onClick={() => setView('offline')}
            title={collapsed ? 'Offline Maps' : undefined}
            className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 transition text-muted hover:bg-elevated hover:text-fg ${
              collapsed ? 'justify-center px-0' : ''
            }`}
          >
            <Download size={17} />
            {!collapsed && <span className="text-[12.5px] font-semibold">Offline Maps</span>}
          </button>
          {user?.role === 'admin' && (
            <button
              onClick={() => setView('admin')}
              title={collapsed ? 'Admin' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 transition ${
                view === 'admin' ? 'bg-accentSoft text-accent' : 'text-muted hover:bg-elevated hover:text-fg'
              } ${collapsed ? 'justify-center px-0' : ''}`}
            >
              <ShieldCheck size={17} />
              {!collapsed && <span className="text-[12.5px] font-semibold">Admin</span>}
            </button>
          )}
        </div>

        <div className={`my-4 h-px bg-line ${collapsed ? 'mx-1' : 'mx-2'}`} />

        {!collapsed && (
          <div className="mb-2 px-2 text-[9.5px] font-bold uppercase tracking-[0.18em] text-muted/70">City graph</div>
        )}
        <div className="space-y-0.5">
          {REGIONS.map((r) => {
            const active = r.id === regionId;
            const saved = offlineRegions.some((o) => o.regionId === r.id);
            return (
              <button
                key={r.id}
                onClick={() => setRegion(r.id)}
                title={`${r.name} · ${r.nameBn}`}
                className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 transition ${
                  active ? 'bg-elevated text-fg' : 'text-muted hover:text-fg'
                } ${collapsed ? 'justify-center px-0' : ''}`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${active ? 'bg-accent' : saved ? 'bg-ok' : 'bg-line'}`}
                />
                {!collapsed && (
                  <>
                    <span className="flex-1 text-left text-[11.5px] font-medium">{r.name}</span>
                    {saved && <Download size={10} className="text-ok/80" aria-label="Saved offline" />}
                  </>
                )}
              </button>
            );
          })}
        </div>

        {!collapsed && (
          <div className="mt-4 rounded-xl border border-line bg-elevated/50 p-2.5">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted">
              {online ? <span className="h-1.5 w-1.5 rounded-full bg-ok" /> : <WifiOff size={11} className="text-warn" />}
              {online ? 'Online · live base map' : 'Offline · local graph only'}
            </div>
            <div className="mt-1 text-[9.5px] leading-snug text-muted/80">
              {offlineRegions.length} region{offlineRegions.length === 1 ? '' : 's'} stored for offline routing.
            </div>
            <button
              onClick={onOpenOffline}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface py-1.5 text-[10px] font-semibold text-fg transition hover:border-accent/40"
            >
              <Download size={11} /> Manage offline maps
            </button>
          </div>
        )}
      </nav>

      <div className={`border-t border-line p-2.5 ${collapsed ? 'flex flex-col items-center gap-2' : 'space-y-2'}`}>
        <button
          onClick={() => setAssistantOpen(true)}
          className={`flex w-full items-center gap-2.5 rounded-xl border border-accent/25 bg-accentSoft px-2.5 py-2.5 text-accent transition hover:bg-accent/20 ${
            collapsed ? 'justify-center px-0' : ''
          }`}
          title="AI Assistant — AI assistant"
        >
          <MessageCircle size={16} />
          {!collapsed && (
            <span className="text-left leading-tight">
              <span className="block text-[11.5px] font-bold">AI Assistant</span>
              <span className="block text-[9.5px] text-accent/75">Grounded AI assistant</span>
            </span>
          )}
        </button>

        <div className={`flex items-center gap-1 ${collapsed ? 'flex-col' : 'justify-between'}`}>
          <button
            onClick={toggleTheme}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:text-fg"
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <button
            onClick={cycleLanguage}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:text-fg"
            title={`Language: ${user?.prefs.lang === 'bn' ? 'বাংলা' : 'English'}`}
            aria-label="Change language"
          >
            <Languages size={14} />
          </button>
          <button
            onClick={() => setAssistantOpen(true)}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line text-muted transition hover:text-fg"
            title="Help & support"
            aria-label="Open help"
          >
            <HelpCircle size={14} />
          </button>
        </div>

        <button
          onClick={() => setView('profile')}
          className={`flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1.5 text-left transition hover:bg-elevated ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          {user ? (
            <Avatar name={user.name} size={30} />
          ) : (
            <span className="grid h-[30px] w-[30px] place-items-center rounded-full border border-line bg-elevated text-muted">
              <UserRound size={14} />
            </span>
          )}
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[11.5px] font-semibold text-fg">
                {user ? user.name : 'Guest mode'}
              </span>
              <span className="block truncate text-[9.5px] capitalize text-muted">
                {user ? `${user.role} · ${theme} theme` : 'Sign in to sync prefs'}
              </span>
            </span>
          )}
          {!collapsed && user?.role === 'admin' && <Badge tone="accent">Admin</Badge>}
        </button>
      </div>
    </aside>
  );
}
