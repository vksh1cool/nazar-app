import { useDriveAlerts } from '../../hooks/useDriveAlerts';

export function DriveModeView() {
  const { speedKmh: speed, nearby, lastAlert, alertsGiven, location: userLocation } = useDriveAlerts();
  const nearbyReports = nearby.map((h) => h.item);
  const distanceById = new Map(nearby.map((h) => [h.item.id, h.distance]));

  return (
    <div className="relative w-full h-full bg-gray-900 text-white">
      {/* Large speed display */}
      <div className="absolute top-24 left-1/2 transform -translate-x-1/2 text-center">
        <div className="text-8xl font-bold mb-2">{Math.round(speed)}</div>
        <div className="text-2xl text-gray-400">km/h</div>
      </div>

      {/* Alert display */}
      {lastAlert && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-red-600 px-8 py-6 rounded-2xl shadow-2xl max-w-2xl animate-pulse">
          <div className="text-center">
            <div className="text-6xl mb-4">
              {lastAlert.type === 'pothole' ? '🕳️' : lastAlert.type === 'garbage' ? '🗑️' : '🚗'}
            </div>
            <div className="text-3xl font-bold mb-2">
              {lastAlert.type.toUpperCase()}
            </div>
            <div className="text-xl">
              {Math.round(lastAlert.distance)}m ahead, {lastAlert.side} side
            </div>
          </div>
        </div>
      )}

      {/* Nearby reports list */}
      <div className="absolute bottom-6 left-6 right-6 bg-white/10 backdrop-blur-sm rounded-lg p-4 max-h-48 overflow-y-auto">
        <h3 className="font-bold mb-3 text-lg">Nearby Alerts</h3>
        
        {nearbyReports.length === 0 ? (
          <p className="text-gray-400 text-sm">No alerts nearby. Drive safe! ✓</p>
        ) : (
          <div className="space-y-2">
            {nearbyReports.map((report) => {
              const distance = distanceById.get(report.id) ?? 0;

              return (
                <div
                  key={report.id}
                  className="flex items-center justify-between bg-white/5 rounded px-3 py-2"
                >
                  <div className="flex items-center space-x-3">
                    <span className="text-2xl">
                      {report.type === 'pothole' ? '🕳️' : report.type === 'garbage' ? '🗑️' : '🚗'}
                    </span>
                    <span className="font-semibold capitalize">{report.type}</span>
                  </div>
                  <span className="text-sm text-gray-300">
                    {Math.round(distance)}m
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Instructions */}
      <div className="absolute top-20 left-6 bg-white/10 backdrop-blur-sm rounded-lg p-4 max-w-xs">
        <div className="flex items-center space-x-2 mb-2">
          <span className="text-2xl">🚗</span>
          <h3 className="font-bold">Drive Mode Active</h3>
        </div>
        <p className="text-sm text-gray-300">
          Voice alerts will warn you of potholes, garbage, and jams ahead.
        </p>
        <div className="mt-3 pt-3 border-t border-white/20 text-xs text-gray-400">
          <p>• Keep your phone mounted</p>
          <p>• Don't touch while driving</p>
          <p>• Follow traffic rules</p>
        </div>
      </div>

      {/* Stats */}
      <div className="absolute top-20 right-6 bg-white/10 backdrop-blur-sm rounded-lg p-4">
        <div className="text-sm space-y-2">
          <div className="flex items-center justify-between space-x-4">
            <span className="text-gray-400">Reports Nearby:</span>
            <span className="font-bold">{nearbyReports.length}</span>
          </div>
          <div className="flex items-center justify-between space-x-4">
            <span className="text-gray-400">Alerts Given:</span>
            <span className="font-bold">{alertsGiven}</span>
          </div>
          {userLocation && (
            <div className="flex items-center justify-between space-x-4 pt-2 border-t border-white/20">
              <span className="text-gray-400">Location:</span>
              <span className="text-xs">
                {userLocation.lat.toFixed(2)}, {userLocation.lng.toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Speed warning */}
      {speed > 60 && (
        <div className="absolute bottom-56 left-1/2 transform -translate-x-1/2 bg-yellow-600 px-6 py-3 rounded-full text-black font-bold animate-pulse">
          ⚠️ Slow down! {Math.round(speed)} km/h
        </div>
      )}
    </div>
  );
}
