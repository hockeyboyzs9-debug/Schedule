import { useState } from 'react';
import { BackButton } from '../../ui/BackButton';
import { buildPrompt } from './prompt';
import { parsePack, type ParsedPack } from './parsePack';
import { deleteUserPack, exportPack, saveUserPack, usePacks } from './packs';
import { ARTIFACT } from '../../engine/mode';
import { useToast } from '../../ui/Toast';
import { ConfirmButton } from '../../ui/ConfirmButton';

/** "Add boards": copy a ready-made prompt into Claude, paste the reply back, done. */
export function BoardsPage() {
  const toast = useToast();
  const packs = usePacks();
  const [theme, setTheme] = useState('');
  const [audience, setAudience] = useState<'family' | 'bar'>('family');
  const [count, setCount] = useState(10);
  const [notes, setNotes] = useState('');
  const [pasted, setPasted] = useState('');
  const [parsed, setParsed] = useState<ParsedPack | null>(null);
  const [name, setName] = useState('');
  const [peek, setPeek] = useState<string | null>(null);

  const prompt = buildPrompt({ theme, audience, count, notes });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      toast.show('Prompt copied! Paste it into Claude.');
    } catch {
      toast.show('Could not copy automatically — press and hold the text to copy it.');
    }
  };

  const preview = () => {
    const p = parsePack(pasted, theme || 'My boards');
    setParsed(p);
    setName(p.title);
  };

  const save = () => {
    if (!parsed || !parsed.boards.length) return;
    saveUserPack(name.trim() || parsed.title, parsed.audience, parsed.boards);
    setParsed(null);
    setPasted('');
    toast.show(`Saved ${parsed.boards.length} boards! They're ready in game setup.`);
  };

  return (
    <div className="phone">
      <div className="topbar">
        <div className="title-group"><BackButton /><h1>ADD BOARDS</h1></div>
      </div>

      <div className="card stack">
        <h2>1 · Describe the boards you want</h2>
        <label className="field">Theme
          <input className="input" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="e.g. Grandma's 80th, 90s nostalgia, football night" />
        </label>
        <div className="seg">
          <button type="button" className={audience === 'family' ? 'on' : ''} onClick={() => setAudience('family')}>👨‍👩‍👧 Family</button>
          <button type="button" className={audience === 'bar' ? 'on' : ''} onClick={() => setAudience('bar')}>🍺 Bar</button>
        </div>
        <div style={{ fontWeight: 700, fontSize: 14 }}>How many boards</div>
        <div className="seg">
          {[5, 10, 20, 30].map((n) => (
            <button type="button" key={n} className={count === n ? 'on' : ''} onClick={() => setCount(n)}>{n}</button>
          ))}
        </div>
        <label className="field">Anything else? (optional)
          <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. lots of Disney, the crowd is mostly teachers" />
        </label>
      </div>

      <div className="card stack">
        <h2>2 · Copy this prompt into Claude</h2>
        <textarea className="input" readOnly value={prompt} rows={8} aria-label="Prompt for Claude" />
        <button className="btn primary" onClick={copy}>📋 Copy prompt</button>
        <div className="muted small">Open the Claude app, paste, and send. Claude replies with your boards in one block.</div>
      </div>

      <div className="card stack">
        <h2>3 · Paste Claude's reply here</h2>
        <textarea className="input" value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder={'PACK: …\nQ: Name something…\n- Answer (other ways) = 40'} aria-label="Paste Claude's reply" />
        <button className="btn" disabled={!pasted.trim()} onClick={preview}>Check boards</button>
        {parsed && (
          <div className="stack">
            <div><b>{parsed.boards.length} boards found</b> <span className="muted small">({parsed.audience})</span></div>
            {parsed.problems.map((p, i) => <div key={i} className="small" style={{ color: 'var(--gold)' }}>⚠️ {p}</div>)}
            <div className="small muted" style={{ whiteSpace: 'pre-line' }}>{parsed.boards.slice(0, 6).map((b) => `• ${b.prompt} (${b.answers.length})`).join('\n')}{parsed.boards.length > 6 ? `\n…and ${parsed.boards.length - 6} more` : ''}</div>
            <label className="field">Pack name<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <button className="btn primary" disabled={!parsed.boards.length} onClick={save}>Save pack</button>
          </div>
        )}
      </div>

      <div className="card stack">
        <h2>Your packs</h2>
        {packs.map((p) => (
          <div key={p.id} className="stack" style={{ borderTop: '1px solid #ffffff1a', paddingTop: 10 }}>
            <div><b>{p.title}</b> <span className="muted small">· {p.boards.length} boards · {p.audience}{p.builtIn ? ' · built in' : ''}</span></div>
            {!p.builtIn && (
              <div className="row">
                <button className="btn ghost small" onClick={() => setPeek(peek === p.id ? null : p.id)}>{peek === p.id ? 'Hide answers' : '👀 Answers'}</button>
                {!ARTIFACT && <button className="btn ghost small" onClick={() => exportPack(p)}>Save file</button>}
                <ConfirmButton onConfirm={() => { deleteUserPack(p.id); }} confirmLabel="Tap to delete">Delete</ConfirmButton>
              </div>
            )}
            {peek === p.id && (
              <div className="small muted">
                {p.boards.map((b) => (
                  <div key={b.id} style={{ marginBottom: 6 }}><b>{b.prompt}</b><br />{b.answers.map((a) => `${a.text} ${a.points}`).join(' · ')}</div>
                ))}
              </div>
            )}
          </div>
        ))}
        <div className="muted small">{ARTIFACT ? 'Packs are saved to your Claude page, so every device sees them — and Claude can edit them for you in chat.' : 'Packs you add are saved on this phone.'} Built-in packs can't be peeked at, so no-host games stay fair.</div>
      </div>
      {toast.node}
    </div>
  );
}
