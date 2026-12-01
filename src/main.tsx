import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/source-sans-3/latin-400.css';
import '@fontsource/source-sans-3/latin-600.css';
import './styles.css';
import App from './App';
import { getSettings } from './lib/db';
import { setUI } from './lib/store';

// Starta på Idag om ingen sida är vald.
if (!window.location.hash) history.replaceState(null, '', '#/idag');

// Kolla PIN-låset innan något innehåll visas.
getSettings()
  .then((s) => s.pinHash && setUI({ locked: true }))
  .catch(() => {})
  .finally(() => {
    ReactDOM.createRoot(document.getElementById('root')!).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
  });
