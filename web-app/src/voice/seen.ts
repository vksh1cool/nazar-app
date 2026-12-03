// How many rides have already announced each report (for the "that pothole again" lines).
// Per-device convenience only: every read and write is wrapped, and the app works without it.

const KEY = 'nazar.voice.seen.v1';
const MAX_ENTRIES = 500;

export type SeenMap = Record<string, { count: number; lastAt: number }>;

export function loadSeen(): SeenMap {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as SeenMap) : {};
  } catch {
    return {};
  }
}

/** Count one more ride for this report. Call once per report per ride. */
export function bumpSeen(id: string, now = Date.now()): void {
  try {
    const map = loadSeen();
    map[id] = { count: (map[id]?.count ?? 0) + 1, lastAt: now };
    const ids = Object.keys(map);
    if (ids.length > MAX_ENTRIES) {
      ids
        .sort((a, b) => map[a].lastAt - map[b].lastAt)
        .slice(0, ids.length - MAX_ENTRIES)
        .forEach((old) => delete map[old]);
    }
    localStorage.setItem(KEY, JSON.stringify(map));
  } catch {
    // Storage blocked or full: repeat-spot lines just do not apply.
  }
}
