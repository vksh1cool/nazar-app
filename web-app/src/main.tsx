import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPerf } from './store/perfStore';

// Decide Lite mode before the first paint (UI-DIET-SPEC 6.1).
initPerf();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
