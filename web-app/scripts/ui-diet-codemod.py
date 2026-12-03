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
  (rf'rounded-t-(?:lg|2xl|3xl)', 'rounded-t-xl'),   # added: sheets use rounded-t-3xl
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
