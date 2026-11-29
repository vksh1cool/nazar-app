import { useState } from 'react';
import { ReportModal } from './ReportModal';

export function ReportButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-24 right-6 z-30 w-16 h-16 bg-primary-600 hover:bg-primary-700 text-white rounded-full shadow-lg flex items-center justify-center transition-all hover:scale-110 active:scale-95"
        aria-label="Report an issue"
      >
        <span className="text-3xl font-bold">+</span>
      </button>

      {isOpen && <ReportModal onClose={() => setIsOpen(false)} />}
    </>
  );
}
