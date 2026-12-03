# Nazar UI diet spec: simple, light, fast (3 Dec 2026)

Owner, 3 Dec: "why there's so much colour in the ui I want it to be simple lightweight clean and
fast no slop ui/ux and also optimized for both phonees and laptop be it modern or old low spec device"

This spec sits on top of MAP-SPEC.md, VOICE-SPEC.md and UX-FLOW-SPEC.md. It changes how things
look and how heavy they are. It does not change any flow, store or service those specs define.
Build time: about 2 h for P0, about 1.5 h more for P1. Deadline: Fri 4 Dec 2026, 2:00 PM PT.

Worktree audited: `nazar-app-wt/submit/web-app` (branch `claude/submission-2026-12-03`, HEAD
`c81c3bc` plus the map workflow's uncommitted files, read on 3 Dec). Paths below are relative to `web-app/`.

**Start this after the MAP, VOICE and UX-FLOW P0 work is committed.** The codemod (section 4)
touches most component files, so running it while another builder edits them will cause conflicts.

---

## 0. Decisions in one screen

| Topic | Decision |
|---|---|
| Colour | One neutral scale (light + dark), one blue accent for primary actions and "you", red only for SOS and danger (confirmed hazards, the hazard alert), and a muted 5-step road-quality scale used only on roads and in the legend |
| Theme | CSS variables on `:root`, flipped by `prefers-color-scheme` and by `data-theme`. Drive Mode is always dark |
| Font | System UI stack. The Google Fonts Inter download is removed |
| Type | 4 sizes (12, 14, 16, 20 px) plus one display size (48 px) for Drive speed and the SOS countdown. Weights 400, 500, 600 |
| Shape | One radius (12 px, `rounded-xl`). `rounded-full` only for circles (SOS, avatar, dots, pins) |
| Depth | No blur, no gradients, no glow. One small shadow, only for things that float over the map |
| Motion | Only a 150 ms sheet slide and the loading spinner. None at all under `prefers-reduced-motion` or Lite mode |
| Layout | Phone first (360 to 414 px). From 768 px the existing side panel shows (already wired in 3 places), made flat and opaque |
| Lite mode | Automatic when `deviceMemory <= 2`, `hardwareConcurrency <= 4`, Save-Data or 2G, or by user toggle: no tilt, no camera easing, fewer map labels, pixel ratio 1, no animation, smaller photos |
| Dependencies | Remove `uuid` and `hash.js` (use `crypto.randomUUID` and `crypto.subtle`) |
| Budgets | Initial JS at most 85 KB gzip; Lighthouse mobile Performance at least 80, Accessibility at least 95 |

---

## 1. Audit: what is on screen today

Counted with a script over `src/**/*.{ts,tsx,css}` (tests excluded), `tailwind.config.js` and `index.html`.

### 1.1 Colour

| What | Count |
|---|---|
| Unique hex values | **21** (`#059669 #18181b #71717a #7c3aed #7f1d1d #8b5cf6 #991b1b #b91c1c #d97706 #dc2626 #eef2f0 #ef4444 #f4f4f5 #f87171 #fbbf24 #fca5a5 #fecaca #fee2e2 #fef2f2 #fff #ffffff`) |
| Unique rgba values | **13** (shadows, the map grid, the SOS glow) |
| Unique Tailwind colour classes | **92**, used **340** times |
| Hue families in classes | **8**: zinc 27, white 19, red 14, amber 10, emerald 7, violet 6, sky 6, slate 3 |
| Translucent "glass" fills (`bg-white/80..95`, `bg-zinc-9xx/40..85`) | **14** variants, **37** uses |
| Category colours | pothole amber, garbage emerald, jam violet (`reportTypes.ts`: tile, text, ring, hex) |
| Status colours | pending amber, verified emerald, in progress sky, others zinc (`StatusBadge.tsx`) |
| Map extras | rider dots violet `#8b5cf6`, pending dot amber `#fbbf24`, user dot sky, red/grey pins |
| Brand logo | red tile (`AppHeader.tsx`), so red appears on every screen even with no danger |
| Focus ring | red (`index.css`), so red also means "focused" |

Files with the most colour classes: `ReportModal.tsx` 52, `DriveModeView.tsx` 42, `SOSOverlay.tsx` 28,
`ReportsPanel.tsx` 27, `Button.tsx` 24, `LegacyProximityMap.tsx` 23, `NazarMap.tsx` 18, `OfficerView.tsx` 17.

### 1.2 Effects

| Effect | Where | Count |
|---|---|---|
| Gradients | `.map-grid` in `index.css`: dot grid plus an emerald-to-blue wash behind the map | 2 |
| Backdrop blur (glass) | `AppHeader`, `ReportsPanel`, `NazarMap` controls, `LegacyProximityMap` controls, `MapAttribution`, `Toaster`, `Sheet` scrim, `DriveModeView` (2) | 9 uses in 8 files |
| Shadows | 27 uses of 10 kinds, including custom `panel`, `fab` and a red `sos` glow; `shadow-xl`/`2xl` on the Drive alert card and SOS buttons | 27 |
| Animations | `fade-in`, `sheet-up`, `toast-in`, `sos-ring` (infinite), `ping` on the user dot (infinite, 2 files), `pulse` (busy state and skeletons), `spin` | 7 kinds |
| Transitions | `transition`, `transition-all`, `transition-colors`, `transition-transform`, `duration-500/700` | 42 class uses incl. animations |
| Emoji | none | 0 |
| Icons | 45 distinct lucide icons. Decorative ones: `Activity`, `Satellite`, `Bell`, `Award`, `Hourglass`, `Users`, `Wrench`, `MapPinned`, `Clock`, `Info` | 45 |
| Radii | `rounded`, `-lg`, `-xl`, `-2xl`, `-3xl`, `-full`, `-t` | 7 |
| Text sizes | 9, 10, 11, 12, 14, 16, 18, 20, 24, 30, 48 px | 11 |
| Font weights | normal, medium, semibold, bold, extrabold | 5 |
| Web font | Inter in 4 weights from Google Fonts: 2 preconnects plus a render-blocking stylesheet | 1 |

### 1.3 Weight (worktree `dist/`, built by the map workflow on 3 Dec)

| Chunk | Gzip | Loaded |
|---|---|---|
| `index-*.js` | 33 KB | first paint |
| `react-vendor-*.js` | 42 KB | first paint |
| `state-vendor-*.js` (zustand + uuid + hash.js) | 10 KB | first paint |
| `index-*.css` | 6 KB | first paint |
| **Initial total** | **85 KB JS + 6 KB CSS** + Inter font | |
| `maplibre-gl-*.js` | 276 KB | lazy (map) |
| `NazarMap-*.js` | 33 KB | lazy (map) |
| `NazarMap-*.css` | 9 KB | lazy (map) |

Also found:
- `vite.config.ts` runtime-caches `fonts.googleapis.com` and `maps.googleapis.com`. Neither is used after this spec.
- Workbox precaches every `.js`, so the 1 MB MapLibre file downloads on service-worker install, even on Save-Data.
- Photo compression already exists (`utils/helpers.ts` `compressImage`: longest edge 1280 px, 200 KB
  JPEG, quality steps down to 0.4, EXIF stripped). Only the Lite numbers need adding.
- Touch targets under 44 px: `Button` size `sm` (36 px, 7 call sites), avatar 36 px (`DemoMenu`),
  toast close 32 px, sheet close 40 px, points badge 36 px, `SyncStatus` 32 px, report filter chips 32 px,
  "Retake" on the photo 36 px.

---

## 2. Design system

### 2.1 Tokens (single source)

`src/theme/tokens.ts` (new). MapLibre cannot read CSS variables, so the map imports hex values from
here; `index.css` holds the same values as RGB triplets, and a test keeps them equal.

```ts
// One palette for the whole app. Change a colour here and in index.css (tokens.test.ts checks both).
export const LIGHT = {
  canvas: '#f5f5f5', surface: '#ffffff', subtle: '#f0f0f1', line: '#e4e4e7',
  ink: '#18181b', ink2: '#52525b', ink3: '#71717a',
  accent: '#1d4ed8', danger: '#dc2626', dangerSoft: '#fef2f2',
} as const;

export const DARK = {
  canvas: '#09090b', surface: '#18181b', subtle: '#27272a', line: '#3f3f46',
  ink: '#f4f4f5', ink2: '#a1a1aa', ink3: '#8c8c96',
  accent: '#2563eb', danger: '#dc2626', dangerSoft: '#450a0a',
} as const;

/** Map-only colours (same in day and night styles). */
export const MAP = {
  hazardConfirmed: LIGHT.danger, // MAP-SPEC 4.3: red = confirmed
  hazardUnverified: LIGHT.ink3,  // grey = unverified
  pending: LIGHT.ink2,           // was amber #fbbf24
  rider: '#a1a1aa',              // demo riders, was violet #8b5cf6
  you: LIGHT.accent,             // user dot, was sky
  stroke: '#ffffff',
} as const;

/** Road quality, best to worst. Used only for road lines, the legend and an 8 px dot in the grade chip. */
export const ROAD_GRADES = [
  { id: 'excellent', label: 'Excellent', color: '#3d8b64', width: 2 },
  { id: 'good',      label: 'Good',      color: '#7ea24a', width: 2.5 },
  { id: 'average',   label: 'Average',   color: '#c9a227', width: 3 },
  { id: 'poor',      label: 'Poor',      color: '#d07a2c', width: 4 },
  { id: 'very_poor', label: 'Very poor', color: '#a63a2a', width: 5 },
] as const;
export type RoadGradeId = (typeof ROAD_GRADES)[number]['id'];
```

**Road-quality names.** The owner proposed "good, better, average, bad, poor" and allowed renames.
Renamed to **Excellent, Good, Average, Poor, Very poor** because "better" is a comparison (better
than what?) and "bad" and "poor" mean the same thing, so a rider cannot tell which is worse. The
new names read in order without a legend. They live in `ROAD_GRADES`, so a rename is one line.
How a road gets its grade (potholes, road size, surface) belongs to the classification work, not
this spec. This spec only fixes how a grade looks.

Rules for the quality scale:
- Never use it for buttons, panels or text colour.
- Always pair the colour with the word (chip: dot plus label) and the line width. Worse roads draw
  thicker, so the scale still reads for colour-blind riders and in greyscale.
- "Very poor" (`#a63a2a`, dark brick) is deliberately duller than danger red (`#dc2626`), so a bad
  road never looks like a confirmed hazard pin.

### 2.2 `index.css` (replace the `@layer base` block and the utilities)

```css
@layer base {
  :root {
    --canvas: 245 245 245; --surface: 255 255 255; --subtle: 240 240 241; --line: 228 228 231;
    --ink: 24 24 27; --ink-2: 82 82 91; --ink-3: 113 113 122;
    --accent: 29 78 216; --danger: 220 38 38; --danger-soft: 254 242 242;
    color-scheme: light;
    font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', 'Helvetica Neue', Arial, sans-serif;
    line-height: 1.5;
    -webkit-font-smoothing: antialiased;
  }
  :root[data-theme='dark'], [data-theme='dark'] {
    --canvas: 9 9 11; --surface: 24 24 27; --subtle: 39 39 42; --line: 63 63 70;
    --ink: 244 244 245; --ink-2: 161 161 170; --ink-3: 140 140 150;
    --accent: 37 99 235; --danger: 220 38 38; --danger-soft: 69 10 10;
    color-scheme: dark;
  }
  @media (prefers-color-scheme: dark) {
    :root:not([data-theme='light']) {
      --canvas: 9 9 11; --surface: 24 24 27; --subtle: 39 39 42; --line: 63 63 70;
      --ink: 244 244 245; --ink-2: 161 161 170; --ink-3: 140 140 150;
      --accent: 37 99 235; --danger: 220 38 38; --danger-soft: 69 10 10;
      color-scheme: dark;
    }
  }
  html, body, #root { height: 100%; }
  body {
    margin: 0; min-width: 320px; overflow: hidden;
    background: rgb(var(--canvas)); color: rgb(var(--ink));
    -webkit-tap-highlight-color: transparent;
  }
  button { touch-action: manipulation; }
  *:focus-visible { outline: 2px solid rgb(var(--accent)); outline-offset: 2px; }
}

@layer utilities {
  .tabular { font-variant-numeric: tabular-nums; }
  .map-grid { background-color: rgb(var(--subtle)); }   /* plain placeholder, no gradient */
  .scrollbar-thin { scrollbar-width: thin; scrollbar-color: rgb(var(--line)) transparent; }
  .safe-bottom { padding-bottom: max(1rem, env(safe-area-inset-bottom)); }
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation: none !important; transition: none !important; scroll-behavior: auto !important; }
}
html[data-lite] *, html[data-lite] *::before, html[data-lite] *::after {
  animation: none !important; transition: none !important;
}
```

Removed: Inter, `font-feature-settings`, `text-rendering: optimizeLegibility` (slow on long text on
old phones), the red focus ring, the gradient grid.

### 2.3 `tailwind.config.js`

```js
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: v('canvas'), surface: v('surface'), subtle: v('subtle'), line: v('line'),
        ink: { DEFAULT: v('ink'), 2: v('ink-2'), 3: v('ink-3') },
        accent: v('accent'),
        danger: { DEFAULT: v('danger'), soft: v('danger-soft') },
      },
      fontFamily: {
        sans: ['system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'Noto Sans', 'Helvetica Neue', 'Arial', 'sans-serif'],
      },
      zIndex: { /* unchanged */ },
      boxShadow: { overlay: '0 1px 3px rgb(0 0 0 / 0.14)' },
      keyframes: { 'sheet-up': { from: { transform: 'translateY(16px)', opacity: '0' }, to: { transform: 'none', opacity: '1' } } },
      animation: { 'sheet-up': 'sheet-up 150ms ease-out' },
    },
  },
  plugins: [],
};
```

The `primary` red scale, `panel`/`fab`/`sos` shadows and the `fade-in`, `toast-in`, `sos-ring`
animations are deleted. Usage: `bg-surface`, `text-ink-2`, `border-line`, `bg-accent`, `text-danger`, `bg-danger-soft`.

### 2.4 Type, spacing, shape

| Token | Value | Tailwind |
|---|---|---|
| Caption | 12 px | `text-xs` (attribution may use `text-[11px]`, the only exception) |
| Body small, buttons, list rows | 14 px | `text-sm` |
| Body | 16 px | `text-base` (all inputs, so iOS does not zoom) |
| Title | 20 px | `text-xl` |
| Display | 48 px | `text-5xl`, only Drive speed and the SOS countdown |
| Weights | 400 / 500 / 600 | `font-normal`, `font-medium`, `font-semibold` |
| Spacing | 4 px grid | Tailwind default steps only, no `[13px]`-style values |
| Radius | 12 px | `rounded-xl`; `rounded-full` only for circles; `rounded-t-xl` for bottom sheets |
| Shadow | `shadow-overlay` | only on things floating over the map: dock buttons, toasts, sheets, map controls |
| Border | 1 px `border-line` | the default way to separate surfaces |

### 2.5 Where each colour is allowed

| Colour | Allowed on |
|---|---|
| Neutrals | everything |
| Accent (blue) | primary button fill (Report, Submit, Drive), selected chip or segment, focus ring, user dot, recenter button |
| Danger (red) | SOS button and overlay, confirmed hazard pins and clusters, the Drive hazard alert's left bar and icon, destructive confirm, error toast icon |
| Road grades | road lines, the legend, the 8 px dot in a grade chip |
| Nothing else | no amber, emerald, violet, sky, slate anywhere |

Category (pothole, garbage, jam) is shown by **icon and word**, never by colour. Status is shown by
**word** (and a small icon only where it adds meaning), never by colour.

---

## 3. Layout

### 3.1 Phone (360 to 414 px, the design width)

Keep UX-FLOW-SPEC 3.1 exactly. Diet changes only:
- Header: opaque `bg-surface border border-line`, no blur. Logo tile becomes `bg-ink text-surface` (red leaves the header).
- Dock: Report is `bg-accent text-white`; SOS stays red, a plain 56 px circle with `shadow-overlay`, no glow, no pulsing ring.
- Nearby panel (dock variant): `bg-surface border-t border-line rounded-t-xl`, opaque.
- At 360 px nothing scrolls sideways; the header holds at most 4 items (UX-FLOW 4.4).

### 3.2 Laptop (768 px and up, tested at 1280 x 800 and 1440 x 900)

The side panel already switches on at 768 px (`App.tsx` `md:flex`, `NazarMap.tsx` line 131
`matchMedia('(min-width: 768px)')`, `MapAttribution` offsets). Keep that breakpoint, so laptops
(1024 px and up) get map plus side panel with no new wiring. Diet changes:
- `ReportsPanel` sidebar: `bg-surface border border-line rounded-xl` (drop `bg-white/95 shadow-panel ring-1 ring-zinc-900/5 backdrop-blur`). Same geometry, so map padding maths stays correct.
- Sheets (`Sheet.tsx`) at `md` and up: centred, `max-w-md`, `rounded-xl`, not a full-width bottom sheet.
- The dock (Report + SOS) stays bottom right of the map, not stretched.
- Text never runs wider than `max-w-prose` inside sheets.

### 3.3 Touch and keyboard

- Every tappable thing is at least 44 x 44 px. `Button` sizes become `sm: h-11`, `md: h-12`, `lg: h-14`. Icon-only buttons are `h-11 w-11`.
  Fix list from 1.3: avatar, toast close, sheet close, points badge, `SyncStatus` (if it is a button), filter chips, "Retake".
- Visible focus: the global `:focus-visible` outline in 2.2. Do not add `outline-none` anywhere without a replacement.
- Sheets trap focus and close on Escape (check that `Sheet.tsx` already does; add if not).

---

## 4. The colour codemod (light-context files)

Save as `web-app/scripts/ui-diet-codemod.py`. Python 3 stdlib only. Dry run by default, prints a
diff summary; `--apply` writes. Run it from `web-app/`. Commit before running so `git diff` shows exactly what it changed.

```python
#!/usr/bin/env python3
"""UI diet codemod: map Tailwind colour/effect classes to tokens. Dry run unless --apply."""
import re, sys, pathlib

APPLY = '--apply' in sys.argv
# Dark or red contexts are edited by hand (section 5).
SKIP = {'DriveModeView.tsx', 'SOSOverlay.tsx', 'SOSButton.tsx', 'AppHeader.tsx', 'MapAttribution.tsx'}
B, E = r'(?<![\w/\-\[])', r'(?![\w/\-\]])'   # class-token boundaries
HUES = 'amber|emerald|violet|slate|sky|green|blue|indigo|orange|yellow|teal|cyan|purple|pink|rose|lime|fuchsia'

RULES = [
  # neutrals (low-alpha white is a tint on a dark surface -> subtle/line; they flip with data-theme)
  (rf'bg-white(?:/(?:80|85|90|95))?', 'bg-surface'),
  (rf'bg-white/(?:5|10)', 'bg-subtle'),
  (rf'bg-white/(?:15|20|25|30)', 'bg-line'),        # keeps hover a step darker than the base
  (rf'(ring|border|divide)-white/\d+', r'\1-line'),
  (rf'bg-slate-(?:800|900|950)', 'bg-canvas'),
  (rf'bg-zinc-(?:50|100)', 'bg-subtle'),
  (rf'bg-zinc-(?:200|300)', 'bg-line'),
  (rf'bg-zinc-400', 'bg-ink-3'),
  (rf'bg-zinc-800', 'bg-accent/90'),
  (rf'bg-zinc-(?:900|950)', 'bg-accent'),
  (rf'text-zinc-(?:950|900|800|700)', 'text-ink'),
  (rf'text-zinc-(?:600|500)', 'text-ink-2'),
  (rf'text-zinc-(?:400|300|200)', 'text-ink-3'),
  (rf'(border|ring|divide|outline)-zinc-(?:50|100|200|300)', r'\1-line'),
  (rf'ring-zinc-900/\d+', 'ring-line'),
  (rf'ring-zinc-900', 'ring-accent'),
  # extra hues -> neutral (sky -> accent)
  (rf'bg-sky-(?:400|500|600)(?:/(\d+))?', lambda m: 'bg-accent' + (f'/{m.group(1)}' if m.group(1) else '')),
  (rf'text-sky-\d+', 'text-accent'),
  (rf'bg-(?:{HUES})-(?:50|100)(?:/\d+)?', 'bg-subtle'),
  (rf'bg-(?:{HUES})-(?:200|300|400|500|600|700)(?:/\d+)?', 'bg-ink-3'),
  (rf'text-(?:{HUES})-(?:500|600|700|800|900)', 'text-ink-2'),
  (rf'text-(?:{HUES})-(?:200|300|400)', 'text-ink-3'),
  (rf'(ring|border)-(?:{HUES})-\d+', r'\1-line'),
  # red -> danger tokens (only the clear cases; the rest is flagged)
  (rf'bg-red-600', 'bg-danger'), (rf'bg-red-(?:700|800)', 'bg-danger/90'),
  (rf'text-red-(?:600|700)', 'text-danger'), (rf'bg-red-(?:50|100)', 'bg-danger-soft'),
  # effects
  (rf'backdrop-blur(?:-\w+|-\[[^\]]+\])? ?', ''),
  (rf'animate-(?:ping|pulse|fade-in|toast-in|sos-ring) ?', ''),
  (rf'transition-all', 'transition-colors'),
  (rf'duration-(?:500|700)', 'duration-150'),
  (rf'shadow-(?:sm|md) ?', ''),
  (rf'shadow-(?:lg|xl|2xl|panel|fab|sos)', 'shadow-overlay'),
  # shape and type
  (rf'rounded(?:-lg|-2xl|-3xl)?', 'rounded-xl'),
  (rf'rounded-t', 'rounded-t-xl'),
  (rf'font-(?:bold|extrabold|black)', 'font-semibold'),
  (rf'text-\[(?:9|10)px\]', 'text-[11px]'),
  (rf'text-(?:lg|2xl|3xl|4xl)', 'text-xl'),
]
FLAG = re.compile(r'(?<![\w-])(?:text-white|bg-black|bg-zinc-9\d\d/\d+|red-\d+|#[0-9a-fA-F]{3,8})')

changed = 0
for p in sorted(pathlib.Path('src/components').rglob('*')):   # components only: services have prose like "rounded"
    if p.suffix not in {'.ts', '.tsx'} or p.name in SKIP or '.test.' in p.name:
        continue
    src = p.read_text(encoding='utf-8'); out = src
    for pat, rep in RULES:
        out = re.sub(B + pat + E, rep, out)
    # collapse double spaces left inside class strings, on changed lines only
    out = '\n'.join(re.sub(r'(?<=\S)  +(?=\S)', ' ', b) if a != b else b
                    for a, b in zip(src.split('\n'), out.split('\n')))
    if out != src:
        changed += 1
        n = sum(1 for a, b in zip(src.splitlines(), out.splitlines()) if a != b)
        print(f'{p}: {n} lines changed')
        for i, line in enumerate(out.splitlines(), 1):
            if FLAG.search(line):
                print(f'   review {p}:{i}: {line.strip()[:110]}')
        if APPLY:
            p.write_text(out, encoding='utf-8')
print(f'{changed} files {"written" if APPLY else "would change (dry run, pass --apply)"}')
```

After `--apply`:
1. `npm run type-check && npm test -- --run` must pass (class strings only changed).
2. Walk every `review` line. Typical fixes: `text-white` on `bg-accent`/`bg-danger` is right and
   stays; `text-white` on anything else becomes `text-ink`; leftover `red-*` that is not SOS/danger
   becomes a neutral token.
3. Check `NazarMap.tsx`: `drive ? 'bg-zinc-900'` (now `bg-accent`) must become `drive ? 'bg-canvas'`.

---

## 5. Hand edits (files the codemod skips, plus non-class colours)

| File | Change |
|---|---|
| `index.html` | Delete the 2 `preconnect` links and the Inter stylesheet. Replace the one `theme-color` meta with `<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">` and `<meta name="theme-color" content="#18181b" media="(prefers-color-scheme: dark)">` |
| `vite.config.ts` | Delete the `google-fonts` and `google-maps-cache` runtimeCaching entries. Remove `uuid` and `hash.js` from `manualChunks['state-vendor']`. P1: section 7 item 9 (precache) |
| `components/Layout/AppHeader.tsx` | Container: `bg-surface border border-line` (light) and the same tokens under `data-theme="dark"` for the drive tone. Logo tile `bg-ink text-surface`, not red. Remove `backdrop-blur-md`, ring and shadow |
| `components/DriveMode/DriveModeView.tsx` | Root element gets `data-theme="dark"`, so every token resolves dark. `bg-zinc-900/950` to `bg-canvas`, `bg-zinc-800` to `bg-subtle`, `text-white` to `text-ink`, `text-zinc-400` to `text-ink-2`, `ring-white/10` to `border border-line`. Speed and status pills: `bg-surface`, no blur. Amber, emerald, sky icons to `text-ink-2`. Drop the `Activity` and `Satellite` icons (the text says it). **Alert card:** `bg-surface border-l-4 border-danger rounded-xl p-4`, icon `text-danger`, title `text-xl font-semibold text-ink`, no `shadow-2xl`, no `animate-sheet-up` |
| `components/Demo/OfficerView.tsx` | Root element gets `data-theme="dark"` (it is a dark screen; the codemod already mapped its classes to tokens that flip). Check the `review` lines for `text-white` (becomes `text-ink`) |
| `components/Demo/DemoMenu.tsx` (or `ProfileSheet` avatar) | Avatar: `bg-subtle text-ink` in both tones, `h-11 w-11` |
| `components/SOS/SOSButton.tsx` | `bg-danger text-white rounded-full h-14 w-14 shadow-overlay`. Delete the `animate-sos-ring` span and `shadow-sos` |
| `components/SOS/SOSOverlay.tsx` | Keep the full red screen (SOS is the one loud moment). `bg-danger`, `text-red-100/200/300` to `text-white/80`, white action buttons with `text-danger`, `shadow-xl` removed, `active:scale-[0.98]` removed |
| `components/Map/MapAttribution.tsx` | `bg-surface/90 text-ink-2 text-[11px] rounded-xl`, no blur, no shadow; the night variant comes free from tokens once `data-theme` is set |
| `components/Map/hazardLayers.ts` | Import `MAP` from `theme/tokens`: `HAZARD_RED = MAP.hazardConfirmed`, `HAZARD_GREY = MAP.hazardUnverified`, rider `MAP.rider`, pending dot `MAP.pending`, strokes `MAP.stroke`. Delete the `hz-alerting` 0.28-opacity halo in Lite mode (section 6) |
| `components/Map/NazarMap.tsx` + `LegacyProximityMap.tsx` | User dot `bg-accent`, halo static `bg-accent/20` (no `animate-ping`). Recenter pill `bg-accent text-white shadow-overlay`. Busy state: `aria-busy` only, no `animate-pulse` |
| `components/Report/reportTypes.ts` | `tile: 'bg-subtle text-ink'`, `text: 'text-ink'`, `ring: 'ring-accent'` for all 3 types; `hex` becomes `MAP.hazardUnverified` (only the list used it) |
| `components/ui/StatusBadge.tsx` | One style for all: `bg-subtle text-ink-2 rounded-xl px-2 py-0.5 text-xs font-medium`. Keep `CloudUpload` for pending sync only; drop `Hourglass`, `Users`, `Wrench`, `CircleCheck` |
| `components/ui/Toaster.tsx` | `bg-surface border border-line shadow-overlay rounded-xl`, no blur, no `animate-toast-in`. Only the error variant shows a coloured icon (`text-danger`); others use `text-ink-2` and drop `Info`/`CircleCheck` |
| `components/ui/Sheet.tsx` | Scrim `bg-black/40` (no blur, no fade). Panel `bg-surface rounded-t-xl md:rounded-xl md:max-w-md`, `animate-sheet-up` kept (150 ms; off under reduced motion and Lite) |
| `components/ui/Button.tsx` | `primary: 'bg-accent text-white hover:bg-accent/90 disabled:bg-line disabled:text-ink-3'`, `secondary: 'bg-surface text-ink border border-line hover:bg-subtle'`, `ghost: 'text-ink-2 hover:bg-subtle'`, `danger: 'bg-danger text-white hover:bg-danger/90'`, `inverse: 'bg-white text-danger'` (SOS only). Sizes `sm: h-11 px-3 text-sm gap-1.5`, `md: h-12 px-4 text-sm gap-2`, `lg: h-14 px-6 text-base gap-2.5`, all `rounded-xl` |
| `hooks/useMapTheme.ts` | After resolving the theme: `document.documentElement.dataset.theme = theme === 'night' ? 'dark' : 'light'`. In `auto`, night is true when the clock says night **or** `matchMedia('(prefers-color-scheme: dark)')` matches, so chrome and map always agree |

---

## 6. Lite mode (old and low-spec devices)

### 6.1 Detection: `src/lib/perf/lite.ts` (new, pure, tested)

```ts
export type LitePref = 'auto' | 'on' | 'off';
const KEY = 'nazar.lite';

type Conn = { saveData?: boolean; effectiveType?: string };
type Nav = Pick<Navigator, 'hardwareConcurrency'> & { deviceMemory?: number; connection?: Conn };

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
  try { const v = localStorage.getItem(KEY); return v === 'on' || v === 'off' ? v : 'auto'; } catch { return 'auto'; }
}
export function writeLitePref(p: LitePref): void {
  try { localStorage.setItem(KEY, p); } catch { /* private mode */ }
}
```

`src/store/perfStore.ts` (new, zustand like the others): `{ pref, lowEnd, lite, setPref(p) }`.
`setPref` writes storage, recomputes `lite`, and toggles `document.documentElement.toggleAttribute('data-lite', lite)`.

`src/main.tsx`: before `createRoot`, compute once with `isLowEnd(navigator as Nav, hasWebGL())` (import
`hasWebGL` from `components/Map/mapSupport`, which is small and eager) and set `data-lite`, so the first
paint is already light.

`lite.test.ts`: 6 cases (4 GB/8 cores = false; 2 GB = true; 4 cores = true; saveData = true; `slow-2g` = true; no WebGL = true) plus `resolveLite` for on/off/auto.

Note: `hardwareConcurrency <= 4` also catches some older dual-core laptops. That is intended; Lite
still shows the full street map, only without tilt and motion.

### 6.2 What Lite changes

| Area | Normal | Lite | File |
|---|---|---|---|
| CSS motion | 150 ms sheet slide | none (`html[data-lite]` rule in 2.2) | `index.css` |
| Map pixel ratio | device (cap 2) | 1 | `NazarMap.tsx`: `pixelRatio={lite ? 1 : Math.min(devicePixelRatio, 2)}`; if the prop type rejects it, call `map.setPixelRatio(1)` in `onLoad` |
| Drive tilt | 55 degrees | 0, `maxPitch={0}` | `NazarMap.tsx`, `useFollowCamera.ts` (`pitch: lite ? 0 : MAP_CONFIG.drive.pitch`) |
| Camera moves | `easeTo` 350 to 400 ms | `jumpTo` (duration 0) | `NazarMap.tsx`, `useFollowCamera.ts` |
| Tile fade | 300 ms browse | 0 | `fadeDuration={lite \|\| drive ? 0 : 300}` |
| Labels | full style | `cleanStyle(style, { lite: true })` drops `fill-extrusion` layers and `symbol` layers whose id starts with `poi`, `housenumber`, `building`, `aeroway` or contains `shield` or `oneway`. Log `style.layers.map(l => l.id)` once to confirm ids | `mapStyle.ts` |
| Alert halo | 26 px red halo | none | `hazardLayers.ts` (filter the `hz-alerting` layer out in lite) |
| Tile cache | default | `maxTileCacheSize={64}` | `NazarMap.tsx` |
| No WebGL | radar fallback | unchanged (already built in `MapView.tsx`) | none |
| Photos | 1280 px, 200 KB | 960 px, 120 KB | `ReportModal.tsx` passes the smaller `compressImage` options when `lite` |

### 6.3 Toggle

In `ProfileSheet` (UX-FLOW 4.4; if it is not built yet, in `DemoMenu`): one row, a 3-way segmented
control "Lite mode: Auto | On | Off" with the hint "Auto is on for this device" or "Auto is off for
this device". Changing it applies immediately; the map picks it up on the next camera move and the
label filter on the next style load (a reload is acceptable for the labels).

---

## 7. Weight cuts

| # | Change | Saves | Files |
|---|---|---|---|
| 1 | Remove Inter web font | 1 render-blocking CSS + 2 to 4 font files (about 60 to 100 KB) and 2 connections | `index.html`, `index.css`, `tailwind.config.js`, `vite.config.ts` |
| 2 | `uuid` to `crypto.randomUUID()` with a `getRandomValues` fallback for old browsers | about 1 KB gzip | `utils/helpers.ts`, `package.json` |
| 3 | `hash.js` to `crypto.subtle.digest('SHA-256')` | most of the 10 KB `state-vendor` chunk | `utils/helpers.ts`, `ReportModal.tsx` line 90, `package.json` |
| 4 | No `backdrop-filter` anywhere | GPU cost on every map frame under the header, panel and controls | codemod |
| 5 | No infinite animations (`ping`, `sos-ring`, `pulse`) | continuous repaints over the map canvas | codemod + hand edits |
| 6 | Lazy-load `ReportModal`, `OfficerView`, `DriveModeView` (and `ProfileSheet`) with `React.lazy` + a `null` Suspense fallback | a few KB off the 33 KB `index` chunk | `App.tsx` (P1) |
| 7 | `SOSOverlay` and `SOSButton` stay **eager** | SOS must never wait for a chunk | none |
| 8 | `sourcemap: 'hidden'` | keeps maps out of the served `//# sourceMappingURL` hint | `vite.config.ts` (P1) |
| 9 | Exclude the MapLibre chunk from precache (`globIgnores: ['**/maplibre-gl-*.js']`) and runtime-cache it `CacheFirst` | 1 MB not downloaded on SW install for riders who never open the map, and on Save-Data | `vite.config.ts` (P1) |

Helper replacements (`utils/helpers.ts`):

```ts
export function generateId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export async function calculateHash(data: string | Uint8Array): Promise<string> {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
```

`ReportModal.tsx` line 90: `setPhoto({ dataUrl, hash: await calculateHash(dataUrl) });` (the function is already `async`).
`crypto.subtle` needs a secure context: https and `localhost` both qualify. Then
`npm uninstall uuid hash.js @types/uuid` (the builder runs this, once the other workflow has finished in the worktree).

Keep: `lucide-react` (tree-shaken per icon), `zustand`, `maplibre-gl`, `react-map-gl`.

---

## 8. Budgets and measurement

### 8.1 Budgets

| Metric | Budget | Today |
|---|---|---|
| Initial JS (files referenced by `dist/index.html`) | at most **85 KB** gzip (aim 78) | 85 KB |
| Initial CSS | at most **8 KB** gzip | 6 KB |
| Lazy map JS (MapLibre + NazarMap) | at most **320 KB** gzip | 309 KB |
| Web-font requests | **0** | 1 stylesheet + fonts |
| Lighthouse mobile (default: 4x CPU slowdown, slow 4G) | Performance at least **80**, LCP at most **2.5 s**, TBT at most **400 ms**, CLS at most **0.05**, Accessibility at least **95**, Best practices at least **95** | not measured |
| Lighthouse desktop | Performance at least **95**, LCP at most **1.2 s**, TBT at most **100 ms**, CLS at most **0.05** | not measured |
| Drive Mode on a throttled phone profile | no long task over **200 ms** after the map has loaded; follow camera runs without dropped seconds | not measured |

The mobile TBT budget is loose on purpose: MapLibre is about 1 MB of JS to parse on a 4x-slowed CPU,
and the map is the home screen. If TBT fails, first try P1 item "defer map mount" (section 9).

### 8.2 Size report: `web-app/scripts/size-report.mjs` (new; add `"size": "node scripts/size-report.mjs"` to `package.json` scripts)

```js
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const BUDGET = { initialJs: 85, initialCss: 8, lazyJs: 320 };
const html = readFileSync('dist/index.html', 'utf8');
const kb = (f) => gzipSync(readFileSync(join('dist/assets', f)), { level: 9 }).length / 1024;
const sum = { initialJs: 0, initialCss: 0, lazyJs: 0 };

for (const f of readdirSync('dist/assets').filter((f) => /\.(js|css)$/.test(f))) {
  const size = kb(f);
  const initial = html.includes(f);
  const key = f.endsWith('.css') ? (initial ? 'initialCss' : null) : initial ? 'initialJs' : 'lazyJs';
  if (key) sum[key] += size;
  console.log(`${initial ? 'INITIAL' : 'lazy   '} ${size.toFixed(1).padStart(7)} KB  ${f}`);
}
let fail = /fonts\.(googleapis|gstatic)\.com/.test(html);
if (fail) console.log('FAIL web font still referenced in index.html');
for (const [k, max] of Object.entries(BUDGET)) {
  const ok = sum[k] <= max; fail ||= !ok;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${k} ${sum[k].toFixed(1)} KB (budget ${max})`);
}
process.exit(fail ? 1 : 0);
```

Note: `lazyJs` sums every lazy chunk, so after item 6 (lazy routes) raise it by the size of those small chunks or exclude them by name.

### 8.3 Commands

```bash
cd web-app
npm run build && npm run size              # budgets 8.1 rows 1-4; exit 1 on breach

# serve the production build (run it in the background; stop it after)
npx vite preview --port 4173 --strictPort

# Lighthouse (free, no key). Mobile is the default preset: emulated phone, 4x CPU, slow 4G.
mkdir -p .lh
npx -y lighthouse@12 http://localhost:4173/ --only-categories=performance,accessibility,best-practices \
  --output=json --output=html --output-path=.lh/mobile --chrome-flags="--headless=new" --quiet
npx -y lighthouse@12 http://localhost:4173/ --preset=desktop --only-categories=performance,accessibility,best-practices \
  --output=json --output=html --output-path=.lh/desktop --chrome-flags="--headless=new" --quiet

# one-line summary per run
python3 - <<'EOF'
import json
for name in ('mobile', 'desktop'):
    r = json.load(open(f'.lh/{name}.report.json'))
    c, a = r['categories'], r['audits']
    print(name, {k: round(v['score'] * 100) for k, v in c.items()},
          'LCP', round(a['largest-contentful-paint']['numericValue']), 'ms',
          'TBT', round(a['total-blocking-time']['numericValue']), 'ms',
          'CLS', round(a['cumulative-layout-shift']['numericValue'], 3))
EOF
```

Add `.lh/` to `web-app/.gitignore`. Run Lighthouse 3 times and keep the median; the street map
loads tiles from OpenFreeMap over the real network, so single runs vary.

Drive Mode check (Lighthouse cannot drive the app): chrome-devtools MCP or DevTools by hand.
1. `emulate` with CPU throttling 4x and network "Slow 4G", viewport 390 x 844.
2. Open the app, Profile, "Demo ride to the nearest pothole".
3. `performance_start_trace`, let the ride run 20 s, `performance_stop_trace`.
4. Pass: no long task over 200 ms after the map's first `load`; the voice alert fires on time.
5. Repeat with Lite mode On and record both.

Record every number in a table at the bottom of this file (date, commit, mobile, desktop, drive, lite).

---

## 9. Prioritized change list

### P0 (for the demo, about 2 h, in this order)

| # | Change | Files | Time |
|---|---|---|---|
| 1 | Tokens: `tokens.ts`, CSS variables with light/dark, Tailwind colours, delete red `primary` scale and custom shadows/animations; `tokens.test.ts` | `src/theme/tokens.ts`, `src/theme/tokens.test.ts`, `src/index.css`, `tailwind.config.js` | 20 min |
| 2 | Remove the web font; theme-color metas; drop dead runtime caches | `index.html`, `index.css`, `tailwind.config.js`, `vite.config.ts` | 5 min |
| 3 | Codemod dry run, then `--apply`, then walk the review lines | `scripts/ui-diet-codemod.py`, about 15 components | 30 min |
| 4 | Hand edits in section 5 (header, Drive, SOS, attribution, map colours, badges, toasts, sheet, button, theme hook) | see table 5 | 30 min |
| 5 | Lite mode: detection, store, `data-lite`, map props, follow camera, label filter, photo sizes, toggle | `src/lib/perf/lite.ts` (+ test), `src/store/perfStore.ts`, `main.tsx`, `NazarMap.tsx`, `useFollowCamera.ts`, `mapStyle.ts`, `hazardLayers.ts`, `ReportModal.tsx`, `ProfileSheet.tsx` or `DemoMenu.tsx` | 40 min |
| 6 | Drop `uuid` and `hash.js` | `utils/helpers.ts`, `ReportModal.tsx`, `vite.config.ts`, `package.json` | 10 min |
| 7 | 44 px touch targets | `Button.tsx` + the 1.3 list | 10 min |
| 8 | `size-report.mjs`, one Lighthouse mobile + desktop run, numbers recorded | `scripts/size-report.mjs`, `package.json`, `.gitignore`, this file | 15 min |

### P1 (only after every P0 check passes)

| # | Change | Files |
|---|---|---|
| 9 | Exclude MapLibre from precache, runtime-cache it | `vite.config.ts` |
| 10 | Lazy `ReportModal`, `OfficerView`, `DriveModeView`, `ProfileSheet` | `App.tsx` |
| 11 | Defer map mount until after first paint: `requestIdleCallback(mount, { timeout: 1500 })`, the `.map-grid` placeholder meanwhile (no spinner, no blocking screen) | `MapView.tsx` |
| 12 | `sourcemap: 'hidden'` | `vite.config.ts` |
| 13 | Trim decorative icons listed in 1.2 that survive section 5 | components |
| 14 | Road-quality legend (5 rows: line swatch at its width, label) in the side panel and the dock panel, shown only when graded roads exist | `ReportsPanel.tsx` |

### Not doing

No icon font, no CSS framework swap, no Preact swap (too risky before the deadline), no custom map
style (OpenFreeMap styles stay; only layers are filtered in Lite).

---

## 10. Acceptance checks

Run all of these before recording the demo.

**Colour and effects (grep from `web-app/`; each must print nothing):**

```bash
grep -rnE "(bg|text|border|ring|from|to|via)-(amber|emerald|violet|sky|slate|green|blue|indigo|orange|yellow|purple|pink)-" src
grep -rnE "backdrop-blur|animate-(ping|pulse|sos-ring|toast-in|fade-in)|bg-gradient|gradient\(|shadow-(lg|xl|2xl|panel|fab|sos)" src
grep -rnF "fonts.googleapis" index.html vite.config.ts src
grep -rnE "from '(uuid|hash\.js)'" src
grep -rnE "#[0-9a-fA-F]{6}" src --include="*.tsx"
```

Allowed hex values live only in `src/theme/tokens.ts` (and `glyphs.ts` white). `red-` may remain
only in `SOSOverlay.tsx`, and should be zero after section 5.

**Behaviour:**
- [ ] `npm run type-check`, `npm run lint`, `npm test -- --run` and `npm run test:sos` pass.
- [ ] `npm run size` exits 0.
- [ ] Lighthouse numbers meet 8.1 (median of 3) and are written in the table below.
- [ ] Home at 360, 390 and 414 px: no horizontal scroll, header at most 4 items, only blue (Report) and red (SOS, confirmed pins) carry colour.
- [ ] Home at 1280 x 800: map plus flat side panel; sheets open centred at most 448 px wide.
- [ ] OS dark mode (or theme set to night): every surface turns dark, text stays readable, map uses the dark style. Drive Mode is dark in both.
- [ ] Touch targets: run in the console at 390 px; it must return `[]` (inline attribution links excepted):
  ```js
  [...document.querySelectorAll('button,a,[role=button],input,select')].filter(e => e.offsetParent)
    .map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), e.getAttribute('aria-label') || e.textContent.trim().slice(0, 24)]; })
    .filter(([w, h, l]) => (w < 44 || h < 44) && !/OpenStreetMap|OpenMapTiles|OpenFreeMap/.test(l))
  ```
- [ ] Tab through Home: every control shows the blue focus outline; Escape closes an open sheet.
- [ ] DevTools "Emulate prefers-reduced-motion: reduce": sheets appear without sliding, nothing moves except the map itself.
- [ ] Lite On: Drive Mode map is flat (no tilt), camera jumps instead of gliding, no POI labels, no halo; a report photo is 960 px or less on its longest edge. Lite Off restores all.
- [ ] With DevTools `navigator.deviceMemory` unavailable (Firefox/Safari), Lite stays Auto and decides from cores and Save-Data without errors.
- [ ] WebGL disabled (`chrome --disable-webgl`): radar fallback shows, with the same neutral colours.
- [ ] SOS: opens instantly from Home, Drive Mode and officer mode, offline too.
- [ ] A screenshot of Home in light and dark is attached to the PR.

---

## 11. Results (fill in)

| Date | Commit | Initial JS KB | Mobile Perf / LCP / TBT / CLS / A11y | Desktop Perf / LCP | Drive long tasks (normal / Lite) |
|---|---|---|---|---|---|
| 3 Dec 2026 | b06bcd6 (before) | 92.5 at 3bd564e, before lazy screens; audit start had 85 + Inter | not measured | not measured | not measured |
| 3 Dec 2026 | f8b8577 | **80.2** (CSS 5.4, map 314.4) | Perf score not measured / LCP **2.44 s** / TBT not measured / CLS **0.00** / A11y **100**, Best practices **100** | Perf not measured / A11y 100, BP 100 | not measured |

How measured: `npm run size` (exit 0). No Lighthouse CLI on this Mac and no global installs allowed, so the
chrome-devtools MCP `lighthouse_audit` was used; it reports Accessibility, Best practices and SEO but
excludes Performance. LCP and CLS come from a PerformanceObserver on the served build (`vite preview`)
at 390 x 844, 4x CPU, Slow 4G, one run (not a median of 3). Web-font requests: 0. Touch-target script
at 390 px returned `[]`. Sheets at 1280 x 800: 448 px wide, centred; side panel 352 px; no horizontal
scroll at 390 or 1280. Service-worker precache: 1523 KiB to 495 KiB (MapLibre excluded).

Section 1 audit re-run (`python3 scripts/ui-audit.py`) on current code:

| What | Before (b06bcd6) | After (f8b8577) |
|---|---|---|
| Tailwind colour classes | 95 unique, 377 uses | 11 unique, 36 uses |
| Hue families in classes | 8 (zinc, white, red, sky, amber, slate, emerald, violet) | 2 (white, black: text on red/blue fills, scrim) |
| Glass fills | 7 variants, 17 uses | 0 |
| Backdrop blur / gradients | 9 / 2 | 0 / 0 |
| Shadows | 25 uses, 8 kinds | 13 uses, 1 kind (`shadow-overlay`) |
| Animations | fade-in, toast-in, sheet-up, spin, ping, pulse, sos-ring | sheet-up (150 ms), spin |
| Radii | 7 kinds | rounded-xl, rounded-full, rounded-t-xl (+1 bare `rounded`) |
| Text sizes | 11 | 7 (12, 14, 16, 20, 48, 11 px attribution, 2 left-over `text-lg`) |
| Font weights | 5 | 3 |
| Lucide icons | 49 | 44 |
| Web font | Inter, render-blocking | none |
