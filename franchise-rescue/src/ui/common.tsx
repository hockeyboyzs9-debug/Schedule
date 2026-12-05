import type { ReactNode } from 'react';
import { TEAM_BY_ID } from '../domain/teams';

export function Badge({ teamId, size }: { teamId: string; size?: 'sm' | 'lg' }) {
  const t = TEAM_BY_ID[teamId];
  if (!t) return null;
  const [c1, c2] = t.colors;
  const light = isLight(c1);
  return (
    <span className={`badge ${size ?? ''}`} style={{ background: `linear-gradient(160deg, ${c1} 0 62%, ${c2} 62%)`, color: light ? '#111' : '#fff', textShadow: light ? 'none' : undefined }}>
      {t.abbr}
    </span>
  );
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 > 170;
}

export function teamColor(teamId: string) {
  const t = TEAM_BY_ID[teamId];
  if (!t) return '#3d8bff';
  return isDark(t.colors[0]) ? t.colors[1] : t.colors[0];
}
function isDark(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return r * 0.299 + g * 0.587 + b * 0.114 < 40;
}

export function Ovr({ v }: { v: number }) {
  const t = v >= 82 ? 't1' : v >= 74 ? 't2' : v >= 66 ? 't3' : 't4';
  return <span className={`ovr ${t}`}>{v}</span>;
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} className={v === value ? 'on' : ''} onClick={() => onChange(v)} role="tab" aria-selected={v === value}>
          {label}
        </button>
      ))}
    </div>
  );
}

export function TopBar({ title, sub, onBack, right }: { title: ReactNode; sub?: ReactNode; onBack?: () => void; right?: ReactNode }) {
  return (
    <div className="topbar">
      {onBack && (
        <button className="back" onClick={onBack} aria-label="Back">
          ‹
        </button>
      )}
      <div className="grow">
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  return (
    <div className="sheet-bg" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="grip" />
        {children}
      </div>
    </div>
  );
}

export function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button className="toggle" style={{ width: '100%', textAlign: 'left' }} onClick={() => onChange(!on)} role="switch" aria-checked={on}>
      <div>
        <div>{label}</div>
        {hint && <div className="small muted">{hint}</div>}
      </div>
      <span className={`switch ${on ? 'on' : ''}`} />
    </button>
  );
}

export const recStr = (r: { w: number; l: number; otl: number }) => `${r.w}-${r.l}-${r.otl}`;
