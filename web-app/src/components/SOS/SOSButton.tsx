import { useSOSStore } from '../../store/sosStore';

export function SOSButton() {
  const { triggerSOS, isActive } = useSOSStore();

  const handleClick = () => {
    if (isActive) return;
    triggerSOS('button');
  };

  return (
    <button
      onClick={handleClick}
      disabled={isActive}
      className={`fixed bottom-6 right-6 z-40 w-20 h-20 rounded-full shadow-2xl flex items-center justify-center transition-all ${
        isActive
          ? 'bg-gray-400 cursor-not-allowed'
          : 'bg-red-600 hover:bg-red-700 hover:scale-110 active:scale-95 animate-pulse-slow'
      }`}
      style={{
        boxShadow: isActive ? 'none' : '0 0 30px rgba(220, 38, 38, 0.5)',
      }}
      aria-label="Emergency SOS"
    >
      <span className="text-white font-bold text-xl">SOS</span>
    </button>
  );
}
