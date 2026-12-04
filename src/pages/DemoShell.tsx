import { useEffect, useState } from 'react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '../AppRoutes';
import { getItem } from '../engine/storage';

/**
 * Test build only (`npm run build:demo`): the phone controls and the TV screen
 * run side by side in ONE page, synced in memory. Wide screens show both;
 * narrow screens (a phone) switch between them with tabs.
 */
export function DemoShell() {
  const [tab, setTab] = useState<'phone' | 'tv'>('phone');
  return (
    <div className={`demo show-${tab}`}>
      <div className="demo-bar">
        <b>TEST MODE</b>
        <span className="demo-note">Phone controls and TV screen on one page.</span>
        <div className="seg demo-tabs">
          <button type="button" className={tab === 'phone' ? 'on' : ''} onClick={() => setTab('phone')} data-testid="tab-phone">📱 Phone</button>
          <button type="button" className={tab === 'tv' ? 'on' : ''} onClick={() => setTab('tv')} data-testid="tab-tv">📺 TV</button>
        </div>
      </div>
      <div className="demo-panes">
        <div className="demo-pane demo-phone" data-testid="pane-phone">
          <div className="demo-scroll">
            <MemoryRouter initialEntries={['/']}>
              <AppRoutes />
            </MemoryRouter>
          </div>
        </div>
        <div className="demo-pane demo-tv" data-testid="pane-tv">
          <MemoryRouter initialEntries={['/display']}>
            <FollowRoom />
            <AppRoutes />
          </MemoryRouter>
        </div>
      </div>
    </div>
  );
}

/** Points the TV pane at whichever room the phone pane last created or opened. */
function FollowRoom() {
  const nav = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    const t = window.setInterval(() => {
      const room = getItem('gs:lastRoom');
      if (room && pathname !== `/display/${room}`) nav(`/display/${room}`);
    }, 400);
    return () => window.clearInterval(t);
  }, [nav, pathname]);
  return null;
}
