import type { FavoriteRoute, Place, RouteMode, SavedPlace, VehicleProfile } from './types';
import { load, save } from './storage';

function savedKey(userId: string) {
  return `saved-places.${userId}`;
}
function favKey(userId: string) {
  return `favorites.${userId}`;
}

export function getSavedPlaces(userId: string): SavedPlace[] {
  return load<SavedPlace[]>(savedKey(userId), []);
}

export function isPlaceSaved(userId: string, placeId: string): boolean {
  return getSavedPlaces(userId).some((p) => p.id === placeId);
}

export function toggleSavedPlace(userId: string, place: Place): SavedPlace[] {
  const list = getSavedPlaces(userId);
  const exists = list.some((p) => p.id === place.id);
  const next = exists ? list.filter((p) => p.id !== place.id) : [{ ...place, savedAt: Date.now(), userId }, ...list];
  save(savedKey(userId), next);
  return next;
}

export function getFavorites(userId: string): FavoriteRoute[] {
  return load<FavoriteRoute[]>(favKey(userId), []);
}

export function addFavorite(
  userId: string,
  input: { name: string; origin: Place; destination: Place; profile: VehicleProfile; mode: RouteMode },
): FavoriteRoute[] {
  const fav: FavoriteRoute = {
    id: `fav-${Date.now().toString(36)}`,
    userId,
    name: input.name,
    origin: input.origin,
    destination: input.destination,
    profile: input.profile,
    mode: input.mode,
    createdAt: Date.now(),
  };
  const next = [fav, ...getFavorites(userId)].slice(0, 20);
  save(favKey(userId), next);
  return next;
}

export function removeFavorite(userId: string, id: string): FavoriteRoute[] {
  const next = getFavorites(userId).filter((f) => f.id !== id);
  save(favKey(userId), next);
  return next;
}
