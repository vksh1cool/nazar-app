// Recovery after a redeploy: an open tab may ask for a hashed chunk that the new
// deploy removed. Cloudflare Pages answers with index.html, the dynamic import
// fails, and the only cure is a fresh page load. Reload at most once per 30 s so
// a chunk that is truly broken (or an offline device) cannot loop.

const KEY = 'nazar-chunk-reload-at';
const WINDOW_MS = 30_000;

const CHUNK_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|is not a valid JavaScript MIME type|ChunkLoadError/i;

export function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err ?? '');
  return CHUNK_ERROR.test(msg);
}

/** Reloads the page unless it already did so in the last 30 s. Returns true when a reload started. */
export function reloadOnce(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < WINDOW_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // No session storage: a reload could loop, so leave it to the Reload button.
    return false;
  }
  window.location.reload();
  return true;
}

/** Vite fires this when a lazy chunk's preload fails (main.tsx). */
export function installChunkReload(): void {
  window.addEventListener('vite:preloadError', () => {
    reloadOnce();
  });
}
