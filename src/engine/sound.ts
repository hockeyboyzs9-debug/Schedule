/**
 * Sound effects synthesized with Web Audio: no files, no licensing.
 * Browsers only allow sound after a user gesture, so call unlock() from a tap/OK press.
 */
let ctx: AudioContext | null = null;
let muted = false;

export function unlockAudio(): void {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx ??= new AC();
  void ctx.resume();
}

export function setMuted(m: boolean): void {
  muted = m;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.25) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ctx.currentTime + start);
  g.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.05);
}

export type Cue = 'ding' | 'top' | 'strike' | 'flip' | 'buzz' | 'tick' | 'fanfare' | 'whoosh' | 'fail' | 'point';

export function play(cue: Cue): void {
  if (!ctx || muted) return;
  switch (cue) {
    case 'ding':
      tone(880, 0, 0.35, 'triangle', 0.3);
      tone(1318.5, 0.08, 0.5, 'triangle', 0.25);
      break;
    case 'top':
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.07, 0.45, 'triangle', 0.28));
      break;
    case 'strike':
      tone(110, 0, 0.7, 'sawtooth', 0.35);
      tone(116, 0, 0.7, 'square', 0.15);
      break;
    case 'flip':
      tone(1400, 0, 0.06, 'square', 0.08);
      break;
    case 'buzz':
      tone(520, 0, 0.18, 'square', 0.2);
      tone(780, 0.12, 0.25, 'square', 0.2);
      break;
    case 'tick':
      tone(1000, 0, 0.05, 'sine', 0.15);
      break;
    case 'point':
      tone(1046.5, 0, 0.12, 'triangle', 0.2);
      break;
    case 'whoosh':
      tone(300, 0, 0.25, 'sine', 0.12);
      tone(600, 0.05, 0.2, 'sine', 0.1);
      break;
    case 'fail':
      [392, 370, 349, 311].forEach((f, i) => tone(f, i * 0.22, 0.3, 'triangle', 0.25));
      break;
    case 'fanfare':
      [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * 0.13, i === 5 ? 0.9 : 0.25, 'triangle', 0.3));
      break;
  }
}
