import { CloudUpload, WifiOff } from 'lucide-react';
import { useMapStore } from '../../store/mapStore';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { cx } from '../../utils/cx';

/** Connectivity and offline-outbox indicator; hidden when all is well. */
export function SyncStatus({ className }: { className?: string }) {
  const online = useOnlineStatus();
  const pending = useMapStore((s) => s.pendingSync);

  if (online && pending === 0) return null;

  const label = !online ? (pending > 0 ? `Offline · ${pending} queued` : 'Offline') : `Syncing ${pending}`;

  return (
    <span
      role="status"
      className={cx(
        'inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold',
        online ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-800',
        className
      )}
      title={
        online
          ? 'Your reports are being uploaded'
          : 'You are offline. Reports are saved and will upload automatically.'
      }
    >
      {online ? <CloudUpload size={14} aria-hidden /> : <WifiOff size={14} aria-hidden />}
      {label}
    </span>
  );
}
