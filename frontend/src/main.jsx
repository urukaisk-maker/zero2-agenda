import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './components/ThemeSystem';
import { MusicProvider } from './contexts/MusicContext';
import App from './App.jsx';
import './index.css';
import logger from './lib/logger';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ThemeProvider>
      <AuthProvider>
        <MusicProvider>
          <App />
        </MusicProvider>
      </AuthProvider>
    </ThemeProvider>
  </React.StrictMode>
);

// PWA: registrar el service worker solo en producción (en dev no debe
// cachear nada para no interferir con el HMR)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    // ?v=<hash|timestamp de build>: cada despliegue trae un SW nuevo (ver
    // public/sw.js y el define __BUILD_ID__ en vite.config.js).
    navigator.serviceWorker.register(`/sw.js?v=${__BUILD_ID__}`).catch((err) => {
      logger.warn('Service worker no disponible:', err);
    });
  });
}
