import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './AppRoutes';
import { DEMO } from './engine/sync';
import { DemoShell } from './pages/DemoShell';

export function App() {
  if (DEMO) return <DemoShell />;
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
