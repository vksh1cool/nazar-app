// Wraps a lazy screen. If its chunk cannot load (a stale tab after a redeploy, or
// offline) the app reloads once or shows a small card, instead of React
// unmounting the whole page. SOS and the map stay on screen either way.

import { Component, Suspense, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { isChunkLoadError, reloadOnce } from '../../lib/app/reloadOnce';

interface Props {
  children: ReactNode;
  /** Full-screen card instead of the small floating one (root boundary). */
  fullScreen?: boolean;
  onDismiss?: () => void;
}

export class LazyBoundary extends Component<Props, { error: unknown }> {
  state: { error: unknown } = { error: null };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidCatch(error: unknown) {
    if (isChunkLoadError(error)) reloadOnce();
    else console.error(error);
  }

  render() {
    const { error } = this.state;
    if (!error) {
      return <Suspense fallback={null}>{this.props.children}</Suspense>;
    }
    const chunk = isChunkLoadError(error);
    const title = chunk ? 'Nazar was updated' : 'Something went wrong';
    const body = chunk
      ? navigator.onLine === false
        ? 'This screen is not saved for offline use. Reconnect, then reload.'
        : 'Reload to get the latest version.'
      : 'Reload the app to carry on.';
    const card = (
      <div
        role="alert"
        className="pointer-events-auto w-full max-w-sm rounded-2xl border border-line bg-surface p-4 text-ink shadow-overlay"
      >
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-ink-2">{body}</p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-accent px-4 text-sm font-semibold text-white"
          >
            <RotateCw size={16} aria-hidden />
            Reload
          </button>
          {this.props.onDismiss && (
            <button
              type="button"
              onClick={() => {
                this.setState({ error: null });
                this.props.onDismiss?.();
              }}
              className="inline-flex h-11 items-center rounded-xl border border-line px-4 text-sm text-ink-2"
            >
              Close
            </button>
          )}
        </div>
      </div>
    );
    return (
      <div
        className={
          this.props.fullScreen
            ? 'flex h-full w-full items-center justify-center bg-canvas p-4'
            : 'pointer-events-none fixed inset-x-0 top-20 z-toast flex justify-center px-4'
        }
      >
        {card}
      </div>
    );
  }
}
