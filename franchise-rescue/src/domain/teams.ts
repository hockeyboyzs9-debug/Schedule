// The 32 NHL clubs and their 2026-27 divisions (personal-use build, see DECISIONS D02).
// Colors are approximate primary/secondary accents.
export type Conference = 'East' | 'West';
export type Division = 'Atlantic' | 'Metropolitan' | 'Central' | 'Pacific';

export type TeamInfo = {
  id: string; // stable abbreviation-independent id, e.g. "t-bos"
  abbr: string;
  city: string;
  name: string;
  conf: Conference;
  div: Division;
  colors: [string, string];
};

const T = (abbr: string, city: string, name: string, div: Division, c1: string, c2: string): TeamInfo => ({
  id: `t-${abbr.toLowerCase()}`,
  abbr,
  city,
  name,
  conf: div === 'Atlantic' || div === 'Metropolitan' ? 'East' : 'West',
  div,
  colors: [c1, c2],
});

export const TEAMS: TeamInfo[] = [
  T('BOS', 'Boston', 'Bruins', 'Atlantic', '#FFB81C', '#111111'),
  T('BUF', 'Buffalo', 'Sabres', 'Atlantic', '#003087', '#FFB81C'),
  T('DET', 'Detroit', 'Red Wings', 'Atlantic', '#CE1126', '#FFFFFF'),
  T('FLA', 'Florida', 'Panthers', 'Atlantic', '#C8102E', '#B9975B'),
  T('MTL', 'Montréal', 'Canadiens', 'Atlantic', '#AF1E2D', '#192168'),
  T('OTT', 'Ottawa', 'Senators', 'Atlantic', '#C52032', '#C2912C'),
  T('TBL', 'Tampa Bay', 'Lightning', 'Atlantic', '#2A5BD7', '#FFFFFF'),
  T('TOR', 'Toronto', 'Maple Leafs', 'Atlantic', '#1E4FA8', '#FFFFFF'),
  T('CAR', 'Carolina', 'Hurricanes', 'Metropolitan', '#CE1126', '#A2AAAD'),
  T('CBJ', 'Columbus', 'Blue Jackets', 'Metropolitan', '#1D4A8C', '#CE1126'),
  T('NJD', 'New Jersey', 'Devils', 'Metropolitan', '#CE1126', '#FFFFFF'),
  T('NYI', 'New York', 'Islanders', 'Metropolitan', '#00539B', '#F47D30'),
  T('NYR', 'New York', 'Rangers', 'Metropolitan', '#0038A8', '#CE1126'),
  T('PHI', 'Philadelphia', 'Flyers', 'Metropolitan', '#F74902', '#FFFFFF'),
  T('PIT', 'Pittsburgh', 'Penguins', 'Metropolitan', '#FCB514', '#111111'),
  T('WSH', 'Washington', 'Capitals', 'Metropolitan', '#C8102E', '#1E3A6E'),
  T('CHI', 'Chicago', 'Blackhawks', 'Central', '#CF0A2C', '#FFD100'),
  T('COL', 'Colorado', 'Avalanche', 'Central', '#8A2846', '#3B7DC4'),
  T('DAL', 'Dallas', 'Stars', 'Central', '#00A15D', '#8F8F8C'),
  T('MIN', 'Minnesota', 'Wild', 'Central', '#2B7A4B', '#DDCBA4'),
  T('NSH', 'Nashville', 'Predators', 'Central', '#FFB81C', '#1E3A6E'),
  T('STL', 'St. Louis', 'Blues', 'Central', '#2457C5', '#FCB514'),
  T('UTA', 'Utah', 'Mammoth', 'Central', '#71AFE5', '#FFFFFF'),
  T('WPG', 'Winnipeg', 'Jets', 'Central', '#4B78C9', '#AC162C'),
  T('ANA', 'Anaheim', 'Ducks', 'Pacific', '#F47A38', '#B9975B'),
  T('CGY', 'Calgary', 'Flames', 'Pacific', '#C8102E', '#F1BE48'),
  T('EDM', 'Edmonton', 'Oilers', 'Pacific', '#FF4C00', '#3A5BA0'),
  T('LAK', 'Los Angeles', 'Kings', 'Pacific', '#A2AAAD', '#FFFFFF'),
  T('SJS', 'San Jose', 'Sharks', 'Pacific', '#00A3AD', '#EA7200'),
  T('SEA', 'Seattle', 'Kraken', 'Pacific', '#68A2B9', '#99D9D9'),
  T('VAN', 'Vancouver', 'Canucks', 'Pacific', '#2C64C4', '#00843D'),
  T('VGK', 'Vegas', 'Golden Knights', 'Pacific', '#B4975A', '#C8CDD0'),
];

export const TEAM_BY_ID: Record<string, TeamInfo> = Object.fromEntries(TEAMS.map((t) => [t.id, t]));
export const DIVISIONS: Division[] = ['Atlantic', 'Metropolitan', 'Central', 'Pacific'];
