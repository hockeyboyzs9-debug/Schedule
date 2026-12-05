import { useEffect } from 'react';
import { dateOf } from '../domain/career';
import { prettyDate } from '../domain/schedule';
import { command, useStore } from '../store/store';
import { TopBar } from './common';
import { useNav } from './nav';

export function Inbox() {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  useEffect(() => {
    if (c.inbox.some((m) => !m.read)) command((x) => x.inbox.forEach((m) => (m.read = true)));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <TopBar title="Inbox" onBack={nav.pop} />
      <div className="screen">
        <div className="card flush">
          <div className="list">
            {c.inbox.map((m) => (
              <div key={m.id} className="item" style={{ alignItems: 'flex-start' }}>
                <div className="grow">
                  <div className="row between"><b>{m.title}</b><span className="small dim">{prettyDate(dateOf(c, m.day))}</span></div>
                  <div className="small muted" style={{ marginTop: 3 }}>{m.body}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
