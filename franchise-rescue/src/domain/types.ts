// Core data model for a Franchise Rescue career (step 1: one NHL season).
// IDs are immutable strings; never identify a player by name or array index.

export type Pos = 'C' | 'LW' | 'RW' | 'D' | 'G';
/** NHL roster, AHL affiliate, or a prospect whose rights the club holds (junior/college/Europe; does not play). */
export type Level = 'NHL' | 'AHL' | 'JR';
export type Difficulty = 'forgiving' | 'realistic' | 'hard';

export const SKATER_ATTRS = [
  'skating', 'shooting', 'passing', 'handling', 'offIQ', 'defIQ',
  'physical', 'blocking', 'faceoffs', 'discipline', 'endurance', 'durability',
] as const;
export const GOALIE_ATTRS = ['reflexes', 'positioning', 'rebound', 'puckPlay', 'consistency', 'endurance', 'durability'] as const;
export type SkaterAttr = (typeof SKATER_ATTRS)[number];
export type GoalieAttr = (typeof GOALIE_ATTRS)[number];
/** Fractional internal ratings 1..99; shown rounded. */
export type Attrs = Partial<Record<SkaterAttr | GoalieAttr, number>>;

export type Injury = { desc: string; gamesLeft: number; since: number };

export type Player = {
  id: string;
  first: string;
  last: string;
  pos: Pos;
  birth: string; // YYYY-MM-DD
  nat: string;
  shoots: 'L' | 'R';
  number: number;
  orgId: string; // team that holds the player (step 1: rights = employer)
  level: Level;
  attrs: Attrs;
  injury: Injury | null;
  /** Real player from the NHL data set (false/absent = generated fictional depth player). */
  real?: boolean;
  /** Ratings estimated without NHL stats (prospects, rookies). */
  est?: boolean;
  nhlId?: number;
  height?: number; // inches
  weight?: number; // pounds
  /** null = unsigned: a free agent (orgId 'FA') or a prospect whose rights a club holds (level JR). */
  contract: Contract | null;
  /** Seasons of pro experience (used for waiver exemption and RFA/UFA status estimates). */
  proYears?: number;
  /** Hidden true potential (ceiling overall). Teams only ever see their scouts' estimate. */
  pot?: number;
  /** Overall at the end of each past season: [season, overall]. */
  hist?: Array<[number, number]>;
  draft?: { year: number; round: number; overall: number; teamId: string };
};

/** Money is always whole dollars (integers). Seasons are start years: 2026 = 2026-27. */
export type Contract = {
  aav: number; // cap hit this team carries
  start: number;
  end: number; // last season covered (inclusive)
  kind: 'ELC' | 'STD';
  clause: 'NMC' | 'NTC' | null;
  est: boolean; // estimated (not from a contracts source)
  retainedPct?: number; // share of the original cap hit kept by a previous team
};

export type DeadCap = { teamId: string; pid: string; amount: number; start: number; end: number; reason: 'retained' | 'buyout' };

export type Pick = { id: string; year: number; round: number; orig: string; owner: string };

export type Txn = { season: number; day: number; kind: 'trade' | 'sign' | 'resign' | 'waiver' | 'buyout' | 'callup' | 'senddown' | 'draft' | 'release' | 'staff'; teams: string[]; text: string };

export type FaOffer = { pid: string; teamId: string; aav: number; years: number; day: number };

export type AwardWin = { award: string; pid?: string; teamId: string; note: string };
export type SeasonRecord = {
  season: number;
  champion: string | null;
  finalist: string | null;
  standings: Array<{ teamId: string; gp: number; w: number; l: number; otl: number; pts: number; gf: number; ga: number }>;
  awards: AwardWin[];
  userTeam: string;
  userFinish: string; // e.g. "2nd Atlantic, lost in round 2"
};

/** Forward lines LW-C-RW, defence pairs L-R, goalies [starter, backup], special teams units. */
export type Lineup = {
  fwd: string[][]; // 4 x 3
  def: string[][]; // 3 x 2
  goalies: string[]; // [starter, backup]
  pp: string[][]; // 2 x 5
  pk: string[][]; // 2 x 4
  restStarterB2B: boolean;
};

export type GameKind = 'RS' | 'PO';
export type Decided = 'REG' | 'OT' | 'SO';

export type GameResult = {
  home: number;
  away: number;
  decided: Decided;
  periods: Array<[number, number]>; // goals per period [home, away]; OT periods included; shootout excluded
  shots: [number, number];
  stars: string[]; // player ids
  so?: { home: number; away: number }; // shootout goals
};

export type Game = {
  id: string;
  day: number;
  home: string;
  away: string;
  kind: GameKind;
  seriesId?: string;
  result?: GameResult;
};

export type SkaterLine = {
  gp: number; g: number; a: number; pm: number; pim: number; sog: number; att: number;
  hits: number; blk: number; gv: number; tk: number; fow: number; fol: number;
  ppg: number; ppa: number; shg: number; sha: number; gwg: number;
  toi: number; toiPP: number; toiSH: number; // seconds
};
export type GoalieLine = {
  gp: number; gs: number; w: number; l: number; otl: number; sa: number; ga: number; so: number; toi: number;
};

/** One player's stats for one team, level and season phase. Key: statKey(). */
export type StatEntry = { pid: string; season: number; teamId: string; level: Level; kind: GameKind; sk?: SkaterLine; gk?: GoalieLine };
export const statKey = (pid: string, season: number, teamId: string, level: Level, kind: GameKind) => `${pid}|${season}|${teamId}|${level}|${kind}`;

export type TeamGameLine = {
  goals: number; sog: number; att: number; ppOpp: number; ppg: number; pim: number; fow: number; hits: number; blk: number;
};

export type BoxPlayer = { pid: string; sk?: SkaterLine; gk?: GoalieLine };
export type BoxScore = {
  gameId: string;
  teams: [TeamGameLine, TeamGameLine]; // [home, away]
  players: [BoxPlayer[], BoxPlayer[]];
  goals: Array<{ period: number; time: number; team: 0 | 1; scorer: string; assists: string[]; strength: string; en: boolean }>;
  penalties: Array<{ period: number; time: number; team: 0 | 1; pid: string; minutes: number; infraction: string }>;
};

export type PbpEvent = {
  t: number; // game seconds elapsed (OT continues past 3600)
  p: number; // period
  k: string; // kind: faceoff, shot, block, miss, save, goal, penalty, hit, takeaway, giveaway, period, end, injury
  team?: 0 | 1;
  pid?: string;
  pid2?: string;
  x?: number; // shot location (feet from center ice toward attacking net, -100..100) when modeled
  y?: number;
  txt?: string;
  score?: [number, number];
};

export type Series = {
  id: string;
  round: number; // 1..4
  conf: 'East' | 'West' | 'Final';
  high: string; // higher seed team id (home ice)
  low: string;
  highSeed: string; // label like "A1", "WC2"
  lowSeed: string;
  wins: [number, number]; // [high, low]
  winner?: string;
};

export type InboxItem = { id: string; day: number; title: string; body: string; read: boolean; kind: 'info' | 'injury' | 'result' | 'action' };

export type SeasonPhase = 'preseason' | 'regular' | 'playoffs' | 'complete' | 'offseason';
export type OffseasonStage = 'awards' | 'draft' | 'resign' | 'fa' | 'ready';

export type Career = {
  schema: 2;
  dataSet: 'real-2026' | 'fictional';
  id: string;
  seed: string;
  gmName: string;
  userTeamId: string;
  difficulty: Difficulty;
  season: number; // start year, e.g. 2026 for 2026-27
  startDate: string; // first day of the calendar (YYYY-MM-DD)
  day: number; // current calendar day index (games on this day not yet played)
  phase: SeasonPhase;
  players: Record<string, Player>;
  lineups: Record<string, Lineup>;
  games: Game[];
  stats: Record<string, StatEntry>;
  boxes: Record<string, BoxScore>; // current season only
  pbp: Record<string, PbpEvent[]>; // current season, user team games only
  series: Series[];
  champion: string | null;
  inbox: InboxItem[];
  revision: number;
  settings: { stopOnInjury: boolean; autoFixLineup: boolean; delegate?: Delegation };
  // ---- step 2: contracts, cap, trades, offseason, history ----
  deadCap: DeadCap[];
  picks: Pick[];
  txns: Txn[];
  history: SeasonRecord[];
  offseason: { stage: OffseasonStage; faDay: number } | null;
  faOffers: FaOffer[];
  /** Player ids whose contract expires and who are now negotiating (re-sign window). */
  expiring: string[];
  // ---- step 3: draft, scouting, development ----
  draft?: DraftState | null;
  scouting?: { points: number; focus: Record<string, number> };
  /** Staff ratings per team (step 4); 1-99, 50 = average. */
  staffSkill?: Record<string, { scouting?: number; development?: number; coaching?: number; goalie?: number }>;
  // ---- step 4: staff, owner, media ----
  staff?: Record<string, Staff>;
  owner?: Owner;
  news?: NewsItem[];
  /** Salary still owed to staff you let go (paid from the business budget in step 5). */
  staffOwed?: number;
  /** Seasons completed in the current job. */
  gmSeasons?: number;
  // ---- step 5: business ----
  biz?: Record<string, Biz>;
};

export type Ledger = { gate: number; concessions: number; merch: number; media: number; sponsors: number; playoffs: number; payroll: number; staff: number; ops: number; facilities: number };
export type Sponsor = { id: string; name: string; perYear: number; years: number; end: number; bonus: number };
export type Biz = {
  market: number; capacity: number; price: number; hype: number; cash: number;
  fac: { training: number; medical: number; arena: number };
  sponsors: Sponsor[]; offers: Sponsor[]; ledger: Ledger; games: number; fans: number;
  history: Array<{ season: number; revenue: number; expenses: number; profit: number; attendance: number; hype: number; rank: number }>;
};

export type StaffRole = 'HC' | 'AC' | 'GC' | 'SC' | 'AHLC';
export type Staff = { id: string; first: string; last: string; role: StaffRole; teamId: string; age: number; skill: number; style: string; salary: number; end: number; hired: number };
export type OwnerGoal = { id: string; kind: 'playoffs' | 'round' | 'points' | 'youth' | 'payroll' | 'profit'; target: number; text: string; met?: boolean };
export type Owner = { first: string; last: string; teamId: string; patience: number; focus: 'win' | 'youth' | 'money'; goals: OwnerGoal[]; security: number; fired: boolean; offers: string[]; warned: boolean };
export type NewsItem = { id: string; season: number; day: number; tag: 'league' | 'team' | 'trade' | 'job'; headline: string; body?: string; teamId?: string };
export type Delegation = { lines: boolean; resign: boolean; fa: boolean; draft: boolean };

export type DraftState = { year: number; prospects: string[]; order: string[]; at: number; lottery: Array<{ teamId: string; from: number; to: number }>; done: boolean };
