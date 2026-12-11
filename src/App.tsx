import { useState } from 'react';
import { useApp } from './state/AppProvider';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import MapCanvas from './components/MapCanvas';
import MapControls from './components/MapControls';
import RightPanel from './components/RightPanel';
import MobileNav from './components/MobileNav';
import AssistantPanel from './components/AssistantPanel';
import ShareDialogs from './components/ShareDialogs';
import IncidentComposer from './components/IncidentComposer';
import DriverMode from './components/DriverMode';
import OfflineModal from './components/OfflineModal';
import SharedPreview from './components/SharedPreview';
import Toasts from './components/Toasts';
import ActivityView from './views/ActivityView';
import AnalyticsView from './views/AnalyticsView';
import AdminView from './views/AdminView';
import ProfileView from './views/ProfileView';

export default function App() {
  const { view } = useApp();
  const [offlineOpen, setOfflineOpen] = useState(false);
  const openOffline = () => setOfflineOpen(true);

  const mapView = view === 'map' || view === 'traffic' || view === 'navigate' || view === 'rickshaw';
  const activityTab = view === 'sharing' ? 'sharing' : 'reports';

  return (
    <div className="flex h-full w-full overflow-hidden bg-bg text-fg">
      <Sidebar onOpenOffline={openOffline} />

      <div className="relative flex min-w-0 flex-1 overflow-hidden">
        {mapView ? (
          <>
            <div className="relative min-w-0 flex-1">
              <MapCanvas active={mapView} />
              <TopBar />
              <MapControls onOpenOffline={openOffline} />
            </div>
            <RightPanel onOpenOffline={openOffline} />
          </>
        ) : (
          <main className="scroll-thin flex-1 overflow-y-auto pb-[74px] md:pb-0">
            {(view === 'activity' || view === 'sharing' || view === 'incidents') && (
              <ActivityView initialTab={activityTab} />
            )}
            {(view === 'analytics' || view === 'predictions') && <AnalyticsView />}
            {view === 'admin' && <AdminView />}
            {view === 'profile' && <ProfileView />}
          </main>
        )}
      </div>

      <MobileNav />

      <AssistantPanel />
      <ShareDialogs />
      <IncidentComposer />
      <DriverMode />
      <OfflineModal open={offlineOpen} onClose={() => setOfflineOpen(false)} />
      <SharedPreview />
      <Toasts />
    </div>
  );
}
