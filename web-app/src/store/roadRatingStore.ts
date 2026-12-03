// Last rated road segments this device computed for its map view (ROAD-QUALITY-SPEC 4, 7.4).
// Read by the road card, the officer "Worst roads" list and Drive Mode. `rated` is in
// memory only; the worst few are kept across reloads so the officer list is not empty.

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { rankWorst, type RatedSegment } from '../lib/roads/roadQuality';
import { safeJSONStorage } from '../lib/app/safeStorage';

/** How many worst roads survive a reload (officer list). */
const KEEP_WORST = 30;

interface RoadRatingState {
  rated: RatedSegment[];
  /** Worst roads from the last non-empty map view, persisted. */
  lastWorst: RatedSegment[];
  /** When the list was last computed (ms), or null before the first map view. */
  updatedAt: number | null;
  set: (rated: RatedSegment[], at: number) => void;
}

export const useRoadRatingStore = create<RoadRatingState>()(
  persist(
    (set) => ({
      rated: [],
      lastWorst: [],
      updatedAt: null,
      set: (rated, updatedAt) =>
        set((prev) => ({
          rated,
          updatedAt,
          lastWorst: rated.length ? rankWorst(rated, KEEP_WORST) : prev.lastWorst,
        })),
    }),
    {
      name: 'nazar-road-ratings',
      storage: safeJSONStorage,
      partialize: (s) => ({ lastWorst: s.lastWorst, updatedAt: s.updatedAt }),
    }
  )
);
