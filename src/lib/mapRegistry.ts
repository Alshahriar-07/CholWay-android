import type { Map as MLMap } from 'maplibre-gl';

let currentMap: MLMap | null = null;

export function registerMap(map: MLMap | null): void {
  currentMap = map;
}

export function getMapInstance(): MLMap | null {
  return currentMap;
}
