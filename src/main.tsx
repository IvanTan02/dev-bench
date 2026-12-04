import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Fonts are bundled (hard rule 1: no CDN). Inter for UI, Geist for headings, Geist Mono for code.
import '@fontsource-variable/inter';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './styles.css';
import { App } from './app/App';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
