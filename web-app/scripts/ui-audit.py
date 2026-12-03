#!/usr/bin/env python3
"""UI diet audit (UI-DIET-SPEC section 1): count colours and effects. Run from web-app/.

Counts over src/**/*.{ts,tsx,css} (tests excluded), tailwind.config.js and index.html.
Read-only; prints one line per metric.
"""
import re
import pathlib
from collections import Counter

files = [p for p in pathlib.Path('src').rglob('*') if p.suffix in {'.ts', '.tsx', '.css'} and '.test.' not in p.name]
files += [pathlib.Path('tailwind.config.js'), pathlib.Path('index.html')]
text = {p: p.read_text(encoding='utf-8') for p in files if p.exists()}
alltext = '\n'.join(text.values())

HUE = r'(?:zinc|white|black|red|amber|emerald|violet|sky|slate|green|blue|indigo|orange|yellow|teal|cyan|purple|pink|rose|lime|fuchsia|gray|neutral|stone|primary)'
COLOR_CLASS = re.compile(rf'(?<![\w-])(?:[a-z]+:)*(?:bg|text|border|ring|divide|outline|from|to|via|fill|stroke|shadow)-{HUE}(?:-\d+)?(?:/\d+)?(?![\w-])')
hexes = Counter(m.lower() for m in re.findall(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', alltext))
rgba = Counter(re.findall(r'rgba?\([^)]*\)', alltext))
classes = Counter(re.sub(r'^(?:[a-z]+:)+', '', m) for m in COLOR_CLASS.findall(alltext))
families = Counter()
for c, n in classes.items():
    m = re.search(rf'-({HUE})', c)
    if m:
        families[m.group(1)] += n
glass = Counter(re.findall(r'(?<![\w-])bg-(?:white/(?:80|85|90|95)|zinc-9\d\d/(?:40|50|60|70|80|85))(?![\w-])', alltext))
blur = re.findall(r'backdrop-blur', alltext)
grad = re.findall(r'bg-gradient|gradient\(', alltext)
shadow = Counter(re.findall(r'(?<![\w-])shadow-(?:sm|md|lg|xl|2xl|panel|fab|sos|overlay)(?![\w-])', alltext))
anim = Counter(re.findall(r'(?<![\w-])animate-[\w-]+', alltext))
trans = re.findall(r'(?<![\w-])(?:transition(?:-\w+)?|duration-\d+)(?![\w-])', alltext)
radii = Counter(re.findall(r'(?<![\w-])rounded(?:-(?:t|b|l|r))?(?:-(?:sm|md|lg|xl|2xl|3xl|full))?(?![\w-])', alltext))
sizes = Counter(re.findall(r'(?<![\w-])text-(?:xs|sm|base|lg|xl|2xl|3xl|4xl|5xl|\[\d+px\])(?![\w-])', alltext))
weights = Counter(re.findall(r'(?<![\w-])font-(?:normal|medium|semibold|bold|extrabold|black)(?![\w-])', alltext))
icons = set()
for t in text.values():
    for m in re.finditer(r"import\s*\{([^}]*)\}\s*from\s*'lucide-react'", t):
        icons |= {s.strip().split(' as ')[0] for s in m.group(1).split(',') if s.strip() and not s.strip().startswith('type ')}

print(f'unique hex: {len(hexes)} {sorted(hexes)}')
print(f'unique rgba: {len(rgba)}')
print(f'tailwind colour classes: {len(classes)} unique, {sum(classes.values())} uses')
print(f'hue families: {len(families)} {dict(families.most_common())}')
print(f'glass fills: {len(glass)} variants, {sum(glass.values())} uses')
print(f'backdrop-blur: {len(blur)}   gradients: {len(grad)}')
print(f'shadows: {sum(shadow.values())} uses {dict(shadow)}')
print(f'animations: {dict(anim)}')
print(f'transitions/durations: {len(trans)}')
print(f'radii: {dict(radii)}')
print(f'text sizes: {dict(sizes)}')
print(f'font weights: {dict(weights)}')
print(f'lucide icons: {len(icons)}')
print(f'web font: {"yes" if "fonts.googleapis" in alltext else "no"}')
per = sorted(((sum(1 for _ in COLOR_CLASS.finditer(t)), str(p)) for p, t in text.items()), reverse=True)[:8]
print('most colour classes:', ', '.join(f'{pathlib.Path(n).name} {c}' for c, n in per))
