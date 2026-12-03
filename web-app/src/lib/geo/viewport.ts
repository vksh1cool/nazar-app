// Pure camera maths for the MapLibre map (MAP-SPEC 5). MapLibre uses 512 px tiles.

const M_PER_PX_Z0 = 78271.51696;

export const metersPerPixel = (lat: number, zoom: number): number =>
  (M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

/** Same 64 px floor and 8 px margin as the old radar view. */
const halfPixels = (usablePx: number) => Math.max(64, usablePx / 2 - 8);

/** Zoom at which `radiusM` spans half of the smaller usable dimension. */
export function radiusToZoom(radiusM: number, lat: number, usablePx: number): number {
  return Math.log2((M_PER_PX_Z0 * Math.cos((lat * Math.PI) / 180) * halfPixels(usablePx)) / radiusM);
}

export function zoomToRadius(zoom: number, lat: number, usablePx: number): number {
  return metersPerPixel(lat, zoom) * halfPixels(usablePx);
}

/** Nearest allowed radius on a log scale. */
export function snapRadius(r: number, radii: readonly number[]): number {
  return radii.reduce(
    (best, x) => (Math.abs(Math.log(x / r)) < Math.abs(Math.log(best / r)) ? x : best),
    radii[0]
  );
}

/** Shortest-path angle blend, result in [0, 360). */
export function lerpAngle(from: number, to: number, t: number): number {
  const d = ((((to - from + 540) % 360) + 360) % 360) - 180;
  return (((from + d * t) % 360) + 360) % 360;
}

/** Drive Mode zoom step by speed. */
export function driveZoom(
  speedKmh: number,
  steps: { zoomSlow: number; zoomMid: number; zoomFast: number }
): number {
  if (speedKmh < 20) return steps.zoomSlow;
  if (speedKmh <= 50) return steps.zoomMid;
  return steps.zoomFast;
}
