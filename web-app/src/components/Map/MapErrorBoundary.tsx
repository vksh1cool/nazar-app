// A crash inside the street map (or a failed chunk download) falls back
// instead of blanking the screen.

import { Component, type ReactNode } from 'react';

export class MapErrorBoundary extends Component<
  { onError: () => void; fallback?: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? this.props.fallback ?? null : this.props.children;
  }
}
