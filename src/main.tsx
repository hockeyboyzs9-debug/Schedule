import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/anton/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import './styles.css';
import { App } from './App';

import { initCloudStorage } from './engine/storage';

const root = createRoot(document.getElementById('root')!);
root.render(<div className="boot">Loading…</div>);
// In the Claude artifact build, saved games load from the cloud first (no-op otherwise).
void initCloudStorage()
  .catch(() => {})
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  );
