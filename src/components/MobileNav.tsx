import { Bike, Map as MapIcon, Navigation2, Activity, UserRound } from 'lucide-react';
import { useApp, type View } from '../state/AppProvider';

const TABS: { view: View; label: string; icon: typeof MapIcon }[] = [
  { view: 'map', label: 'Map', icon: MapIcon },
  { view: 'navigate', label: 'Navigate', icon: Navigation2 },
  { view: 'rickshaw', label: 'Rickshaw', icon: Bike },
  { view: 'activity', label: 'Activity', icon: Activity },
  { view: 'profile', label: 'Profile', icon: UserRound },
];

export default function MobileNav() {
  const { view, setView } = useApp();
  return (
    <nav className="glass safe-bottom fixed inset-x-0 bottom-0 z-50 flex h-[62px] items-stretch border-x-0 border-b-0 border-t px-1 md:hidden">
      {TABS.map((tab) => {
        const active = view === tab.view;
        const Icon = tab.icon;
        return (
          <button
            key={tab.view}
            onClick={() => setView(tab.view)}
            className={`relative flex flex-1 flex-col items-center justify-center gap-1 transition ${
              active ? 'text-accent' : 'text-muted'
            }`}
            aria-current={active ? 'page' : undefined}
          >
            {active && <span className="absolute top-0 h-[2.5px] w-6 rounded-full bg-accent" />}
            <Icon size={19} strokeWidth={active ? 2.3 : 1.9} />
            <span className="text-[9.5px] font-semibold">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
