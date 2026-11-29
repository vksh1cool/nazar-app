// Location service for GPS handling

import type { Location, Coordinates } from '../types';
import { reverseGeocode } from '../utils/geo';

class LocationService {
  private watchId: number | null = null;
  private currentPosition: GeolocationPosition | null = null;

  /**
   * Request location permission
   */
  async requestPermission(): Promise<boolean> {
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      return result.state === 'granted' || result.state === 'prompt';
    } catch {
      // Fallback: try to get position directly
      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          () => resolve(true),
          () => resolve(false)
        );
      });
    }
  }

  /**
   * Get current location (one-time)
   */
  async getCurrentLocation(highAccuracy: boolean = false): Promise<Location> {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('Geolocation not supported'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (position) => {
          this.currentPosition = position;
          
          const location: Location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
          };

          // Reverse geocode to get address
          try {
            location.address = await reverseGeocode(location);
          } catch {
            // Address is optional
          }

          resolve(location);
        },
        (error) => {
          reject(new Error(this.getErrorMessage(error.code)));
        },
        {
          enableHighAccuracy: highAccuracy,
          timeout: 30000,
          maximumAge: 10000,
        }
      );
    });
  }

  /**
   * Watch position (continuous updates)
   */
  watchPosition(
    callback: (location: Location) => void,
    errorCallback?: (error: Error) => void
  ): void {
    if (this.watchId !== null) {
      this.stopWatching();
    }

    this.watchId = navigator.geolocation.watchPosition(
      (position) => {
        this.currentPosition = position;
        
        const location: Location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };

        callback(location);
      },
      (error) => {
        if (errorCallback) {
          errorCallback(new Error(this.getErrorMessage(error.code)));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 5000,
      }
    );
  }

  /**
   * Stop watching position
   */
  stopWatching(): void {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  /**
   * Get last known position
   */
  getLastPosition(): Location | null {
    if (!this.currentPosition) return null;

    return {
      lat: this.currentPosition.coords.latitude,
      lng: this.currentPosition.coords.longitude,
      accuracy: this.currentPosition.coords.accuracy,
    };
  }

  /**
   * Get current heading (compass)
   */
  async getHeading(): Promise<number | null> {
    if (!this.currentPosition?.coords.heading) return null;
    return this.currentPosition.coords.heading;
  }

  /**
   * Get current speed
   */
  getSpeed(): number | null {
    if (!this.currentPosition?.coords.speed) return null;
    // Convert m/s to km/h
    return this.currentPosition.coords.speed * 3.6;
  }

  /**
   * Check if location accuracy is acceptable
   */
  isAccuracyAcceptable(accuracy: number): boolean {
    return accuracy <= 50; // meters
  }

  /**
   * Get error message from error code
   */
  private getErrorMessage(code: number): string {
    switch (code) {
      case 1:
        return 'Location permission denied';
      case 2:
        return 'Location unavailable';
      case 3:
        return 'Location request timeout';
      default:
        return 'Unknown location error';
    }
  }
}

export const locationService = new LocationService();
