import { CircleAlert, CircleCheck, Info, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { useToastStore, type ToastTone } from '../../store/toastStore';
import { cx } from '../../utils/cx';

const toneStyles: Record<ToastTone, { icon: LucideIcon; className: string }> = {
  success: { icon: CircleCheck, className: 'text-emerald-600' },
  error: { icon: CircleAlert, className: 'text-red-600' },
  warning: { icon: TriangleAlert, className: 'text-amber-600' },
  info: { icon: Info, className: 'text-sky-600' },
};

export function Toaster() {
  const { toasts, dismiss } = useToastStore();

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-toast flex flex-col items-center gap-2 px-4 pt-[max(1rem,env(safe-area-inset-top))]"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((t) => {
        const { icon: Icon, className } = toneStyles[t.tone];
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm animate-toast-in items-start gap-3 rounded-2xl bg-white/95 p-3.5 shadow-panel ring-1 ring-zinc-900/5 backdrop-blur"
          >
            <Icon size={20} className={cx('mt-0.5 shrink-0', className)} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-zinc-900">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm text-zinc-600">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              className="-m-1 grid h-8 w-8 shrink-0 place-items-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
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
