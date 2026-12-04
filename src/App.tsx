import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { ARTIFACT, DEMO } from './engine/mode';
import { DemoShell } from './pages/DemoShell';

export function App() {
  if (DEMO) return <DemoShell />;
  if (ARTIFACT) {
    // Inside Claude the page can't change its own address; screens switch in memory.
    // Open the link with #tv on the end to start on the TV screen.
    const start = /^#tv/i.test(window.location.hash) ? '/display' : '/';
    return (
      <MemoryRouter initialEntries={[start]}>
        <AppRoutes />
      </MemoryRouter>
    );
  }
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
