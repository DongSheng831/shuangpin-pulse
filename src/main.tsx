import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import {
  AppErrorBoundary,
  clearLegacyAssetCachesAndActivateSw,
  isChunkLoadError,
  tryReloadForStaleChunk
} from './components/AppErrorBoundary';
import './styles/magazine.css';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    if (tryReloadForStaleChunk()) {
      event.preventDefault();
    }
  });

  window.addEventListener('unhandledrejection', (event) => {
    if (isChunkLoadError(event.reason) && tryReloadForStaleChunk()) {
      event.preventDefault();
    }
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);

if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const registerSw = () => {
    const scheduleIdle =
      typeof window.requestIdleCallback === 'function'
        ? (cb: () => void) => window.requestIdleCallback(cb, { timeout: 2500 })
        : (cb: () => void) => window.setTimeout(cb, 2000);

    scheduleIdle(() => {
      void clearLegacyAssetCachesAndActivateSw();
      void navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          if (reg.waiting) {
            reg.waiting.postMessage({ type: 'SKIP_WAITING' });
          }
          return reg.update().catch(() => {});
        })
        .catch(() => {
          // Ignore service worker registration errors
        });
    });
  };

  if (document.readyState === 'complete') {
    registerSw();
  } else {
    window.addEventListener('load', registerSw, { once: true });
  }
}
