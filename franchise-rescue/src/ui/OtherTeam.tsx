import { useState } from 'react';
import { TEAM_BY_ID } from '../domain/teams';
import { useStore } from '../store/store';
import { Badge, Seg, TopBar } from './common';
import { useNav } from './nav';
import { RosterList, TeamStats } from './Team';

export function OtherTeam({ id }: { id: string }) {
  const c = useStore((s) => s.career)!;
  const nav = useNav();
  const [tab, setTab] = useState<'roster' | 'stats'>('roster');
  const t = TEAM_BY_ID[id];
  return (
    <>
      <TopBar title={`${t.city} ${t.name}`} sub={`${t.conf}ern Conference · ${t.div}`} onBack={nav.pop} right={<Badge teamId={id} />} />
      <div className="screen">
        <Seg value={tab} onChange={setTab} options={[['roster', 'Roster'], ['stats', 'Stats']]} />
        {tab === 'roster' ? <RosterList c={c} teamId={id} /> : <TeamStats c={c} teamId={id} />}
      </div>
    </>
  );
}
