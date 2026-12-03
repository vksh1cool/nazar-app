// White type glyphs for hazard pins, drawn from the same lucide icons the list
// uses (REPORT_TYPE_META), so there is one source of truth for icons.

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { ReportType } from '../../types';
import { REPORT_TYPE_META } from '../Report/reportTypes';

const SIZE = 32;

function addGlyph(map: MapLibreMap, type: ReportType) {
  const id = `hz-${type}`;
  if (map.hasImage(id)) return;
  let svg = renderToStaticMarkup(
    createElement(REPORT_TYPE_META[type].icon, { size: SIZE, color: '#fff', strokeWidth: 2.5 })
  );
  if (!svg.includes('xmlns=')) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  const img = new Image(SIZE, SIZE);
  img.onload = () => {
    if (!map.hasImage(id)) map.addImage(id, img, { pixelRatio: 2 });
  };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Adds glyphs now and again whenever a style swap drops them. */
export function registerGlyphs(map: MapLibreMap) {
  (Object.keys(REPORT_TYPE_META) as ReportType[]).forEach((t) => addGlyph(map, t));
  map.on('styleimagemissing', (e: { id: string }) => {
    const type = e.id.startsWith('hz-') ? (e.id.slice(3) as ReportType) : null;
    if (type && type in REPORT_TYPE_META) addGlyph(map, type);
  });
}
