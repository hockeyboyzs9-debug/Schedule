import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Home } from './pages/Home';
import { HostPage } from './pages/HostPage';
import { CodeEntry, DisplayPage } from './pages/DisplayPage';
import { CrowdSetup } from './games/crowd-says/Setup';
import { BoardsPage } from './games/crowd-says/Boards';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/crowd-says/new" element={<CrowdSetup />} />
        <Route path="/boards" element={<BoardsPage />} />
        <Route path="/host/:room" element={<HostPage />} />
        <Route path="/display" element={<CodeEntry />} />
        <Route path="/display/:room" element={<DisplayPage />} />
        <Route path="*" element={<Home />} />
      </Routes>
    </BrowserRouter>
  );
}
