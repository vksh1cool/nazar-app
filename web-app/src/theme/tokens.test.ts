import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { DARK, LIGHT } from './tokens';

// vitest stubs CSS imports (even ?raw), so read the file itself.
const css = readFileSync(new URL('../index.css', import.meta.url), 'utf8');

const triplet = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ');
const VARS: Record<string, keyof typeof LIGHT> = {
  canvas: 'canvas', surface: 'surface', subtle: 'subtle', line: 'line',
  ink: 'ink', 'ink-2': 'ink2', 'ink-3': 'ink3', accent: 'accent', danger: 'danger', 'danger-soft': 'dangerSoft',
  'danger-ink': 'dangerInk',
};
/** Reads `--name: r g b;` pairs from the first block matching the selector. */
function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  expect(start, selector).toBeGreaterThan(-1);
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*([\d ]+);/g)].map((m) => [m[1], m[2].trim()]));
}

describe('theme tokens', () => {
  it('index.css light values equal tokens.ts LIGHT', () => {
    const b = block(':root {');
    for (const [v, k] of Object.entries(VARS)) expect(b[v], v).toBe(triplet(LIGHT[k]));
  });
  it('both dark blocks equal tokens.ts DARK', () => {
    for (const sel of ["[data-theme='dark'] {", ":root:not([data-theme='light']) {"]) {
      const b = block(sel);
      for (const [v, k] of Object.entries(VARS)) expect(b[v], `${sel} ${v}`).toBe(triplet(DARK[k]));
    }
  });
});
