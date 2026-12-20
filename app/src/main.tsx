import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/lexend';
import '@fontsource-variable/cormorant-garamond';
import '@fontsource/great-vibes';
import './styles/tokens.css';
import { App } from './app/App';
import { startAnalytics } from './lib/firebase';
import { warmServer } from './lib/api';

startAnalytics();
// Wake a sleeping chat server before the user finishes typing.
warmServer();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
