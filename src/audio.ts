let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => { muted = m; };

function ac(): AudioContext {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new C();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(f: number, d: number, type: OscillatorType = 'sine', vol = 0.1, slideTo?: number, delay = 0) {
  if (muted) return;
  try {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    const t = c.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + d);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + d + 0.03);
  } catch { /* audio tidak tersedia */ }
}

export function sfx(name: string) {
  switch (name) {
    case 'click': tone(520, 0.06, 'triangle', 0.07); break;
    case 'jump': tone(360, 0.16, 'square', 0.05, 760); break;
    case 'land': tone(130, 0.08, 'sine', 0.08); break;
    case 'coin': tone(1040, 0.08, 'square', 0.04); tone(1560, 0.14, 'square', 0.04, undefined, 0.07); break;
    case 'good': tone(660, 0.12, 'triangle', 0.09); tone(880, 0.18, 'triangle', 0.09, undefined, 0.1); break;
    case 'bad': tone(220, 0.28, 'sawtooth', 0.07, 90); break;
    case 'hit': tone(160, 0.3, 'sawtooth', 0.09, 60); break;
    case 'crumble': tone(100, 0.25, 'square', 0.04, 50); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.1, undefined, i * 0.12)); break;
    case 'lose': [440, 370, 311, 220].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.06, undefined, i * 0.14)); break;
    default: break;
  }
}
