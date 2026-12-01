import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import '@fontsource-variable/sora';
import '@fontsource-variable/inter';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

// Ask the browser not to wipe streaks and bests when it clears space.
navigator.storage?.persist?.().catch(() => {});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
