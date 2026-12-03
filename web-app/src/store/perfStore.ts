// Lite mode state (UI-DIET-SPEC 6.1). main.tsx calls initPerf() before the first render, so
// the first paint is already light. html[data-lite] switches off all CSS motion.
import { create } from 'zustand';
import { hasWebGL } from '../components/Map/mapSupport';
import { isLowEnd, readLitePref, resolveLite, writeLitePref, type LitePref, type Nav } from '../lib/perf/lite';

interface PerfState {
  pref: LitePref;
  lowEnd: boolean;
  lite: boolean;
  setPref: (p: LitePref) => void;
}

const apply = (lite: boolean) => {
  if (typeof document !== 'undefined') document.documentElement.toggleAttribute('data-lite', lite);
};

export const usePerfStore = create<PerfState>((set, get) => ({
  pref: 'auto',
  lowEnd: false,
  lite: false,
  setPref: (pref) => {
    writeLitePref(pref);
    const lite = resolveLite(pref, get().lowEnd);
    apply(lite);
    set({ pref, lite });
  },
}));

export function initPerf(): void {
  const pref = readLitePref();
  const lowEnd = isLowEnd(navigator as Nav, hasWebGL());
  const lite = resolveLite(pref, lowEnd);
  apply(lite);
  usePerfStore.setState({ pref, lowEnd, lite });
}

/** Non-hook read for map code that runs outside React renders. */
export const isLite = () => usePerfStore.getState().lite;
