import { telemetryStore, type FeedMode } from '@/hooks/telemetryStore';
import { workspaceStore } from './workspaceStore';

/** Changes what every workspace shows. If the chosen station has nothing there, the first one that does is chosen instead. */
export function showMode(mode: FeedMode) {
  telemetryStore.setMode(mode);
  const { stations } = telemetryStore.getSnapshot(), { stationId } = workspaceStore.getSnapshot();
  if (stations.length && !stations.some((s) => s.id === stationId)) workspaceStore.set((p) => ({ ...p, stationId: stations[0].id }));
}
