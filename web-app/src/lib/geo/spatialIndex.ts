// Uniform-grid spatial index for fast radius queries.
//
// Items are bucketed into fixed-size lat/lng cells. A radius query only
// inspects the cells overlapping the query's bounding box and then applies
// an exact Haversine check, turning the O(n) scan that ran on every GPS tick
// into roughly O(k) where k is the number of items near the user.
//
// Note: longitude wrap-around at the antimeridian is not handled; that is
// fine for the India-first deployment and documented here deliberately.

import type { Coordinates } from '../../types';
import { calculateDistance } from '../../utils/geo';

const METERS_PER_DEGREE_LAT = 111_320;

export interface SpatialItem {
  id: string;
  location: Coordinates;
}

export interface SpatialHit<T> {
  item: T;
  /** Distance from the query centre in metres. */
  distance: number;
}

export class SpatialIndex<T extends SpatialItem> {
  private readonly cellDeg: number;
  private readonly cells = new Map<string, Map<string, T>>();
  private readonly itemCell = new Map<string, string>();

  constructor(cellSizeMeters = 250) {
    this.cellDeg = cellSizeMeters / METERS_PER_DEGREE_LAT;
  }

  get size(): number {
    return this.itemCell.size;
  }

  insert(item: T): void {
    this.remove(item.id);
    const key = this.cellKey(item.location.lat, item.location.lng);
    let bucket = this.cells.get(key);
    if (!bucket) {
      bucket = new Map();
      this.cells.set(key, bucket);
    }
    bucket.set(item.id, item);
    this.itemCell.set(item.id, key);
  }

  remove(id: string): boolean {
    const key = this.itemCell.get(id);
    if (key === undefined) return false;
    const bucket = this.cells.get(key);
    bucket?.delete(id);
    if (bucket && bucket.size === 0) this.cells.delete(key);
    this.itemCell.delete(id);
    return true;
  }

  clear(): void {
    this.cells.clear();
    this.itemCell.clear();
  }

  /** Replace the index contents with `items`. */
  rebuild(items: Iterable<T>): void {
    this.clear();
    for (const item of items) this.insert(item);
  }

  /** Items within `radiusMeters` of `center`, nearest first. */
  queryRadius(center: Coordinates, radiusMeters: number, filter?: (item: T) => boolean): SpatialHit<T>[] {
    const dLat = radiusMeters / METERS_PER_DEGREE_LAT;
    const cosLat = Math.max(Math.cos((center.lat * Math.PI) / 180), 1e-6);
    const dLng = radiusMeters / (METERS_PER_DEGREE_LAT * cosLat);

    const rowMin = Math.floor((center.lat - dLat) / this.cellDeg);
    const rowMax = Math.floor((center.lat + dLat) / this.cellDeg);
    const colMin = Math.floor((center.lng - dLng) / this.cellDeg);
    const colMax = Math.floor((center.lng + dLng) / this.cellDeg);

    const cellCount = (rowMax - rowMin + 1) * (colMax - colMin + 1);
    const candidates =
      cellCount > this.cells.size ? this.allItems() : this.itemsInCells(rowMin, rowMax, colMin, colMax);

    const hits: SpatialHit<T>[] = [];
    for (const item of candidates) {
      if (filter && !filter(item)) continue;
      const distance = calculateDistance(center, item.location);
      if (distance <= radiusMeters) hits.push({ item, distance });
    }
    return hits.sort((a, b) => a.distance - b.distance);
  }

  private *itemsInCells(rowMin: number, rowMax: number, colMin: number, colMax: number): Generator<T> {
    for (let row = rowMin; row <= rowMax; row++) {
      for (let col = colMin; col <= colMax; col++) {
        const bucket = this.cells.get(`${row}:${col}`);
        if (bucket) yield* bucket.values();
      }
    }
  }

  private *allItems(): Generator<T> {
    for (const bucket of this.cells.values()) yield* bucket.values();
  }

  private cellKey(lat: number, lng: number): string {
    return `${Math.floor(lat / this.cellDeg)}:${Math.floor(lng / this.cellDeg)}`;
  }
}
