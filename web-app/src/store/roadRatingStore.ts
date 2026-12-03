// Last rated road segments this device computed for its map view (ROAD-QUALITY-SPEC 4, 7.4).
// Read by the road card, the officer "Worst roads" list and Drive Mode. In memory only.

import { create } from 'zustand';
import type { RatedSegment } from '../lib/roads/roadQuality';

interface RoadRatingState {
  rated: RatedSegment[];
  /** When the list was last computed (ms), or null before the first map view. */
  updatedAt: number | null;
  set: (rated: RatedSegment[], at: number) => void;
}

export const useRoadRatingStore = create<RoadRatingState>((set) => ({
  rated: [],
  updatedAt: null,
  set: (rated, updatedAt) => set({ rated, updatedAt }),
}));
