import { useEffect, useRef, useState } from 'react';
import { useMapStore } from '../../store/mapStore';
import { locationService } from '../../services/location.service';
import { ReportMarker } from './ReportMarker';
import { COLORS } from '../../utils/constants';
import type { Coordinates } from '../../types';

export function MapView() {
  const mapRef = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<any>(null);
  const [userMarker, setUserMarker] = useState<any>(null);
  
  const { center, zoom, reports, setCenter, setZoom, setUserLocation } = useMapStore();

  useEffect(() => {
    // Initialize simple map (no external library for now - using plain canvas)
    // In production, replace with Google Maps or Mapbox
    
    // Get user's current location
    locationService.getCurrentLocation().then((location) => {
      setCenter({ lat: location.lat, lng: location.lng });
      setUserLocation({ lat: location.lat, lng: location.lng });
    }).catch((error) => {
      console.error('Failed to get location:', error);
    });
  }, [setCenter, setUserLocation]);

  return (
    <div className="relative w-full h-full bg-gray-100">
      {/* Placeholder map (replace with actual map library) */}
      <div
        ref={mapRef}
        className="w-full h-full bg-gradient-to-br from-green-100 to-blue-100"
        style={{
          backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(120, 119, 198, 0.3), transparent 50%), radial-gradient(circle at 80% 80%, rgba(255, 177, 153, 0.3), transparent 50%)',
        }}
      >
        {/* Map info overlay */}
        <div className="absolute top-20 left-4 bg-white rounded-lg shadow-lg p-4 max-w-xs z-10">
          <div className="flex items-center space-x-2 mb-3">
            <div className="text-2xl">🗺️</div>
            <div>
              <h2 className="font-bold text-gray-800">Map View</h2>
              <p className="text-xs text-gray-500">
                {reports.length} reports in your area
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-red-600"></div>
                <span>Potholes</span>
              </div>
              <span className="font-semibold text-gray-700">
                {reports.filter(r => r.type === 'pothole').length}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                <span>Garbage</span>
              </div>
              <span className="font-semibold text-gray-700">
                {reports.filter(r => r.type === 'garbage').length}
              </span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 rounded-full bg-orange-600"></div>
                <span>Traffic Jams</span>
              </div>
              <span className="font-semibold text-gray-700">
                {reports.filter(r => r.type === 'jam').length}
              </span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-gray-200">
            <div className="flex items-center space-x-1 text-xs text-gray-500">
              <span>📍</span>
              <span>
                {center.lat.toFixed(4)}, {center.lng.toFixed(4)}
              </span>
            </div>
          </div>
        </div>

        {/* Reports List */}
        <div className="absolute top-20 right-4 bg-white rounded-lg shadow-lg max-h-96 overflow-y-auto max-w-xs z-10">
          <div className="sticky top-0 bg-white px-4 py-3 border-b border-gray-200">
            <h3 className="font-bold text-gray-800">Recent Reports</h3>
          </div>

          <div className="divide-y divide-gray-200">
            {reports.length === 0 ? (
              <div className="p-4 text-center text-gray-500 text-sm">
                No reports yet. Be the first!
              </div>
            ) : (
              reports.slice(0, 10).map((report) => (
                <ReportMarker key={report.id} report={report} />
              ))
            )}
          </div>
        </div>

        {/* Center marker */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
          <div className="relative">
            <div className="w-4 h-4 bg-blue-600 rounded-full border-2 border-white shadow-lg"></div>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-12 h-12 bg-blue-400 rounded-full opacity-20 animate-ping"></div>
          </div>
        </div>
      </div>
    </div>
  );
}
