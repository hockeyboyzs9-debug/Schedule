// CBA constants by season. Money in whole dollars. Each value carries its verification status (DECISIONS S06,
// docs/RULES_REGISTER.md). Seasons are start years (2026 = 2026-27).

export type Status = 'verified' | 'unverified';
type CapYear = { upper: number; lower: number; minSalary: number; elcMax: number; status: Status };

// Filled from the 2025 MOU / league announcements where verified; later years project +5% a season (unverified).
export const CAP_TABLE: Record<number, CapYear> = {
  // min salary + ELC max: verified from the 2025 MOU (items 26, 29). Upper/lower: league-announced figures
  // (Jan 30 2025 letter, not in the MOU text); 2028+ follow the MOU formula (lower = upper - $30M, upper >= $104M).
  2026: { upper: 104_000_000, lower: 76_900_000, minSalary: 850_000, elcMax: 1_000_000, status: 'unverified' },
  2027: { upper: 113_500_000, lower: 83_500_000, minSalary: 900_000, elcMax: 1_000_000, status: 'unverified' },
  2028: { upper: 122_000_000, lower: 92_000_000, minSalary: 950_000, elcMax: 1_000_000, status: 'unverified' },
  2029: { upper: 128_000_000, lower: 98_000_000, minSalary: 1_000_000, elcMax: 1_000_000, status: 'unverified' },
};

export function capYear(season: number): CapYear {
  if (CAP_TABLE[season]) return CAP_TABLE[season];
  const last = Math.max(...Object.keys(CAP_TABLE).map(Number));
  const base = CAP_TABLE[last];
  const g = Math.pow(1.05, season - last);
  const r = (x: number) => Math.round((x * g) / 100_000) * 100_000;
  const upper = r(base.upper);
  return { upper, lower: upper - 30_000_000, minSalary: r(base.minSalary), elcMax: base.elcMax, status: 'unverified' };
}

export const CBA = {
  maxSalaryPct: 0.2, // max single-player cap hit, share of the upper limit
  maxTermResign: 7, // verified: MOU item 38 (own player on reserve list since the trade deadline)
  maxTermOther: 6, // verified: MOU item 38
  maxContracts: 50, // signed contracts per organization
  maxRetained: 3, // retained-salary contracts a team may carry
  maxRetainPct: 0.5,
  buriedExtra: 375_000, // cap relief limit when a one-way player is in the minors: min salary + this
  ufaAge: 27, // Group 3 UFA: 27 by June 30 or 7 accrued seasons
  ufaYears: 7,
  waiverExemptAge: 22, // simplified waiver exemption
  ltirGames: 10, // games out to qualify for LTIR relief (simplified from 10 games and 24 days)
  tradeDeadline: '2027-03-05', // unverified
  faDays: 5, // free-agency rounds simulated
};

export function maxTerm(resign: boolean) {
  return resign ? CBA.maxTermResign : CBA.maxTermOther;
}

export const money = (n: number) => {
  if (Math.abs(n) < 500) return "$0";
  const a = Math.abs(n);
  const s = a >= 1_000_000 ? `$${(a / 1_000_000).toFixed(a % 1_000_000 === 0 ? 0 : a >= 10_000_000 ? 1 : 2)}M` : `$${Math.round(a / 1000)}K`;
  return n < 0 ? '-' + s : s;
};
