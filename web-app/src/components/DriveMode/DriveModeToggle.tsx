import { useMapStore } from '../../store/mapStore';

export function DriveModeToggle() {
  const { driveMode, setDriveMode } = useMapStore();

  return (
    <button
      onClick={() => setDriveMode(!driveMode)}
      className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-semibold transition-colors ${
        driveMode
          ? 'bg-primary-600 text-white'
          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
      }`}
    >
      <span className="text-lg">{driveMode ? '🚗' : '🗺️'}</span>
      <span className="hidden sm:inline">
        {driveMode ? 'Drive Mode' : 'Map View'}
      </span>
    </button>
  );
}
