import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ReportModal } from './ReportModal';

export function ReportButton() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="pointer-events-auto inline-flex h-14 items-center gap-2 rounded-xl bg-accent px-5 font-semibold text-white shadow-overlay transition-transform hover:bg-accent/90 active:scale-95"
        aria-haspopup="dialog"
      >
        <Plus size={20} strokeWidth={2.5} aria-hidden />
        Report
      </button>

      {isOpen && <ReportModal onClose={() => setIsOpen(false)} />}
    </>
  );
}
