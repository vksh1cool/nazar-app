import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPerf } from './store/perfStore';
import { initTheme } from './hooks/useMapTheme';
import { installChunkReload } from './lib/app/reloadOnce';
import { LazyBoundary } from './components/ui/LazyBoundary';

// Decide Lite mode before the first paint (UI-DIET-SPEC 6.1).
initPerf();
// Theme too, so the UI does not paint light and flip dark when the map chunk loads.
initTheme();
// A tab left open across a redeploy reloads once instead of going blank.
installChunkReload();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LazyBoundary fullScreen>
      <App />
    </LazyBoundary>
  </React.StrictMode>
);
