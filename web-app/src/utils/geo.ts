// Geospatial utility functions

import type { Coordinates } from '../types';

/**
 * Calculate distance between two coordinates using Haversine formula
 * @returns distance in meters
 */
export function calculateDistance(a: Coordinates, b: Coordinates): number {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (a.lat * Math.PI) / 180;
  const φ2 = (b.lat * Math.PI) / 180;
  const Δφ = ((b.lat - a.lat) * Math.PI) / 180;
  const Δλ = ((b.lng - a.lng) * Math.PI) / 180;

  const a_calc =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a_calc), Math.sqrt(1 - a_calc));

  return R * c;
}

/**
 * Calculate bearing from point A to point B
 * @returns bearing in degrees (0-360)
 */
export function calculateBearing(a: Coordinates, b: Coordinates): number {
  const φ1 = (a.lat * Math.PI) / 180;
  const φ2 = (b.lat * Math.PI) / 180;
  const Δλ = ((b.lng - a.lng) * Math.PI) / 180;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  const bearing = ((θ * 180) / Math.PI + 360) % 360;

  return bearing;
}

/**
 * Calculate which side (left/right/center) a point is relative to heading
 */
export function calculateSide(
  userHeading: number,
  reportBearing: number
): 'left' | 'right' | 'center' {
  const diff = (reportBearing - userHeading + 360) % 360;

  if (diff > 345 || diff < 15) return 'center';
  if (diff < 180) return 'right';
  return 'left';
}

/**
 * Calculate speed from two position readings
 * @returns speed in km/h
 */
export function calculateSpeed(
  pos1: { coords: Coordinates; timestamp: number },
  pos2: { coords: Coordinates; timestamp: number }
): number {
  const distance = calculateDistance(pos1.coords, pos2.coords);
  const timeSeconds = (pos2.timestamp - pos1.timestamp) / 1000;
  
  if (timeSeconds === 0) return 0;
  
  const metersPerSecond = distance / timeSeconds;
  const kmPerHour = metersPerSecond * 3.6;
  
  return Math.round(kmPerHour * 10) / 10; // Round to 1 decimal
}

/**
 * Check if two reports are duplicates (within radius)
 */
export function areReportsDuplicate(
  a: Coordinates,
  b: Coordinates,
  radiusMeters: number = 20
): boolean {
  return calculateDistance(a, b) <= radiusMeters;
}

/**
 * Format distance for display
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)}m`;
  }
  return `${(meters / 1000).toFixed(1)}km`;
}

/**
 * Get human-readable address from coordinates (mock for now)
 */
export async function reverseGeocode(coords: Coordinates): Promise<string> {
  // In production, use Google Geocoding API or AWS Location Service
  return `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`;
}
