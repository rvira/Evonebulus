import TopBar from './TopBar.jsx';
import HealthPanel from './HealthPanel.jsx';
import EventList from './EventList.jsx';
import EventDetail from './EventDetail.jsx';
import MapKey from './MapKey.jsx';
import DemoCaption from './DemoCaption.jsx';
import { useTurfStore } from '../state/useTurfStore.js';

// All 2D UI. Knows nothing about three.js: it reads and writes the store only.
export default function Overlay({ webgl, mapMode }) {
  const selectedId = useTurfStore((s) => s.selectedId);
  const sample = useTurfStore((s) => s.sample);
  const demo = useTurfStore((s) => s.demo);
  return (
    <div className="flex h-full flex-col">
      <TopBar />
      {sample && !demo && (
        <div className="pointer-events-auto mx-4 mt-2 rounded-lg border border-amber/30 bg-ink-900/90 px-3 py-2 text-[13px] text-ink-300">
          Sample data for previewing the map. Remove <span className="font-mono">?sample</span> to see your real intel
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-4 p-4">
        <aside data-panel="left" className="pointer-events-auto flex w-[380px] shrink-0 flex-col gap-3 max-md:w-full">
          <HealthPanel />
          <EventList />
        </aside>
        <div className="flex-1" />
        {selectedId && (
          <aside data-panel="right" className="pointer-events-auto w-[400px] shrink-0 max-lg:absolute max-lg:inset-x-4 max-lg:bottom-4 max-lg:top-auto max-lg:w-auto max-lg:max-h-[60%]">
            <EventDetail />
          </aside>
        )}
      </div>
      {webgl && <MapKey mapMode={mapMode} />}
      {demo && <DemoCaption />}
    </div>
  );
}
