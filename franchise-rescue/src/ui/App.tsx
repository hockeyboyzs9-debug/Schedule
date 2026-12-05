import { useEffect, useMemo, useState } from 'react';
import { TEAM_BY_ID } from '../domain/teams';
import { loadCareer } from '../store/save';
import { getState, setCareer, stopAdvance, useStore, useVersion } from '../store/store';
import { dateOf } from '../domain/career';
import { prettyDate } from '../domain/schedule';
import { teamColor } from './common';
import { NavCtx, type Overlay, type Tab } from './nav';
import { Launch } from './Launch';
import { Home } from './Home';
import { TeamScreen } from './Team';
import { League } from './League';
import { GameScreen } from './Game';
import { PlayerScreen } from './Player';
import { Settings } from './Settings';
import { Inbox } from './Inbox';
import { OtherTeam } from './OtherTeam';
import { ShopScreen, TradeScreen } from './Trade';
import { FreeAgents } from './Offseason';
import { DraftScreen } from './Draft';

export function App() {
  const [loading, setLoading] = useState(true);
  const [restored, setRestored] = useState<string | null>(null);
  const career = useStore((s) => s.career);
  useVersion();
  const [tab, setTab] = useState<Tab>('home');
  const [stack, setStack] = useState<Overlay[]>([]);

  useEffect(() => {
    void loadCareer().then((r) => {
      if (r) {
        setCareer(r.career, false);
        if (r.source === 'cloud') setRestored('Restored your career from your Claude backup.');
      }
      setLoading(false);
    });
  }, []);

  const nav = useMemo(
    () => ({
      tab,
      setTab: (t: Tab) => {
        setStack([]);
        setTab(t);
        window.scrollTo(0, 0);
      },
      push: (o: Overlay) => {
        setStack((s) => [...s, o]);
        window.scrollTo(0, 0);
      },
      pop: () => setStack((s) => s.slice(0, -1)),
    }),
    [tab],
  );

  if (loading) return <div className="boot">Loading…</div>;
  if (!career) return <Launch onStarted={() => { setTab('home'); setStack([]); }} />;

  const top = stack[stack.length - 1];
  const accent = teamColor(career.userTeamId);
  const unread = career.inbox.filter((m) => !m.read).length;
  return (
    <NavCtx.Provider value={nav}>
      <div className="app" style={{ ['--accent' as string]: accent === '#FFFFFF' ? '#3d8bff' : undefined }}>
        {restored && (
          <div className="banner info" style={{ margin: '10px 14px 0' }} onClick={() => setRestored(null)}>
            ☁️ {restored}
          </div>
        )}
        {top ? (
          top.kind === 'game' ? <GameScreen id={top.id} key={top.id} /> :
          top.kind === 'player' ? <PlayerScreen id={top.id} key={top.id} /> :
          top.kind === 'settings' ? <Settings /> :
          top.kind === 'team' ? <OtherTeam id={top.id} key={top.id} /> :
          top.kind === 'trade' ? <TradeScreen key={JSON.stringify(top)} partner={top.partner} want={top.want} give={top.give} /> :
          top.kind === 'shop' ? <ShopScreen key={top.pid} pid={top.pid} /> :
          top.kind === 'fa' ? <FreeAgents /> :
          top.kind === 'draft' ? <DraftScreen /> :
          <Inbox />
        ) : tab === 'home' ? <Home /> : tab === 'team' ? <TeamScreen /> : <League />}
        <nav className="tabs">
          <div className="tabs-inner">
            {([['home', '🏠', 'Home'], ['team', '🏒', TEAM_BY_ID[career.userTeamId].abbr], ['league', '🏆', 'League']] as const).map(([t, ic, label]) => (
              <button key={t} className={tab === t && !top ? 'on' : ''} onClick={() => nav.setTab(t)}>
                <span className="ic">{ic}</span>
                {label}
                {t === 'home' && unread > 0 && <span className="dot">{unread > 9 ? '9+' : unread}</span>}
              </button>
            ))}
          </div>
        </nav>
        <BusyOverlay />
      </div>
    </NavCtx.Provider>
  );
}

function BusyOverlay() {
  const busy = useStore((s) => s.busy);
  const c = getState().career;
  if (!busy || !c) return null;
  const date = prettyDate(dateOf(c));
  return (
    <div className="busy">
      <div className="box">
        <div className="label">{busy.label}</div>
        <div className="muted" style={{ marginBottom: 14 }}>{date}{c.phase === 'playoffs' ? ' · Playoffs' : ''}</div>
        <div className="progress"><i style={{ width: `${Math.min(100, ((c.day - busy.startDay) % 60) * 1.7 + 4)}%` }} /></div>
        <button className="btn sm" style={{ marginTop: 18 }} onClick={stopAdvance}>Stop</button>
      </div>
    </div>
  );
}
