// Lite mode for old and low-spec devices (UI-DIET-SPEC 6). Pure, so it is easy to test.

export type LitePref = 'auto' | 'on' | 'off';
const KEY = 'nazar.lite';

type Conn = { saveData?: boolean; effectiveType?: string };
export type Nav = Pick<Navigator, 'hardwareConcurrency'> & { deviceMemory?: number; connection?: Conn };

export function isLowEnd(nav: Nav, hasGL: boolean): boolean {
  const c = nav.connection;
  return (
    !hasGL ||
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 2) ||
    (nav.hardwareConcurrency > 0 && nav.hardwareConcurrency <= 4) ||
    c?.saveData === true ||
    /(^|-)2g$/.test(c?.effectiveType ?? '')
  );
}

export const resolveLite = (pref: LitePref, lowEnd: boolean) => pref === 'on' || (pref === 'auto' && lowEnd);

export function readLitePref(): LitePref {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'on' || v === 'off' ? v : 'auto';
  } catch {
    return 'auto';
  }
}

export function writeLitePref(p: LitePref): void {
  try {
    localStorage.setItem(KEY, p);
  } catch {
    /* private mode: keep it for this session only */
  }
}
