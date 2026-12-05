// Upgrades saved careers from older builds so a save is never lost.
import { assignInitialContracts } from './contracts';
import { createPicks } from './trade';
import { ensureClassAndPotential } from './draft';
import { initStaff } from './staff';
import { initBusiness } from './business';
import type { Career } from './types';

export function migrate(raw: Career): Career {
  const c = raw as unknown as Omit<Career, 'schema'> & { schema: number };
  if (c.schema === 1) {
    // step 1 -> 2: contracts, picks, history, season on stat lines
    for (const p of Object.values(c.players)) if (p.contract === undefined) p.contract = null;
    for (const [k, e] of Object.entries(c.stats)) {
      if (e.season === undefined) {
        e.season = c.season;
        const [pid, teamId, level, kind] = k.split('|');
        delete c.stats[k];
        c.stats[`${pid}|${c.season}|${teamId}|${level}|${kind}`] = e;
      }
    }
    Object.assign(c, { deadCap: [], picks: [], txns: [], history: [], offseason: null, faOffers: [], expiring: [] });
    c.dataSet ??= 'real-2026';
    assignInitialContracts(c as unknown as Career);
    createPicks(c as unknown as Career, c.season + 1, c.season + 3);
    c.schema = 2;
  }
  // step 3 fields (same schema; added lazily)
  if (!c.draft && c.phase !== 'offseason') ensureClassAndPotential(c as unknown as Career);
  if (!c.staff) initStaff(c as unknown as Career);
  if (!c.biz) initBusiness(c as unknown as Career);
  return c as unknown as Career;
}
