import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// Fonts are bundled with the app (no request to Google Fonts: works offline and leaks nothing).
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-ext-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-ext-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-ext-600.css';
import '@fontsource/inter/latin-700.css';
import '@fontsource/inter/latin-ext-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-ext-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-ext-600.css';
import './index.css';
import './glass.css';
import { installTauriBridge, isTauri } from './lib/tauriBridge';
import { LANG } from './i18n';
import { applyTheme, loadTheme } from './lib/theme';

document.documentElement.lang = LANG;

async function start() {
  // The bridge has to be there before the interface looks for it.
  if (isTauri()) await installTauriBridge();
  const theme = loadTheme();
  applyTheme(theme);
  if (isTauri() && theme === 'desktop') void window.agentCanvasAPI?.setDesktopGlass?.(true);
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}

void start();
