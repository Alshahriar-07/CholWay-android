import type { OfflineRegionRecord, Place, RegionId, RoadEdge, RoadNode } from './types';

/**
 * IndexedDB persistence for downloaded regions. A downloaded region stores the
 * locally routable road graph plus its place index, so search and routing keep
 * working with no connection. Base-map tiles that were already viewed are
 * cached separately by the service worker.
 */

const DB_NAME = 'trafficmind-offline';
const DB_VERSION = 1;
const STORE = 'regions';

export interface OfflineRegionPayload {
  record: OfflineRegionRecord;
  nodes: Record<string, RoadNode>;
  edges: RoadEdge[];
  places: Place[];
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'record.regionId' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveOfflineRegion(payload: OfflineRegionPayload): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(payload);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflineRegion(regionId: RegionId): Promise<OfflineRegionPayload | null> {
  const db = await openDb();
  const result = await new Promise<OfflineRegionPayload | null>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(regionId);
    req.onsuccess = () => resolve((req.result as OfflineRegionPayload) ?? null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return result;
}

export async function listOfflineRegions(): Promise<OfflineRegionRecord[]> {
  try {
    const db = await openDb();
    const result = await new Promise<OfflineRegionPayload[]>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly');
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result as OfflineRegionPayload[]);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result.map((item) => item.record);
  } catch {
    return [];
  }
}

export async function deleteOfflineRegion(regionId: RegionId): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(regionId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
