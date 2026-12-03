import { CircleAlert, X } from 'lucide-react';
import { useToastStore } from '../../store/toastStore';


export function Toaster() {
  const { toasts, dismiss } = useToastStore();

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-toast flex flex-col items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((t) => {
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface p-3.5 shadow-overlay"
          >
            {/* Only errors carry a coloured icon (UI-DIET-SPEC 5). */}
            {t.tone === 'error' && <CircleAlert size={20} className="mt-0.5 shrink-0 text-danger" aria-hidden />}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm text-ink-2">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-m-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-3 hover:bg-subtle hover:text-ink"
              aria-label="Dismiss notification"
            >
              <X size={16} aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
