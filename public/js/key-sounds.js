// Mechanical keyboard sounds, built from the way a key behaves: a short knock (noise)
// that makes the case and keycap ring (modes), plus a softer sound as the key comes back up.
// modes are [frequency in Hz, strength, seconds to fade].
export const KEY_SOUNDS = {
  creamy: { name: 'Creamy', gain: 0.8, up: 0.3, modes: [[330, 1, 0.02], [610, 0.75, 0.016], [980, 0.3, 0.009]], noise: { a: 0.4, d: 0.007, low: 1700 } },
  thocky: { name: 'Thocky', gain: 1, up: 0.22, modes: [[135, 1, 0.026], [245, 0.8, 0.022], [430, 0.3, 0.012]], noise: { a: 0.4, d: 0.006, low: 850 } },
  clacky: { name: 'Clacky', gain: 0.6, up: 0.4, modes: [[1150, 0.7, 0.011], [2250, 0.8, 0.008], [3700, 0.45, 0.005]], noise: { a: 0.8, d: 0.006, low: 7000 } },
  clicky: { name: 'Clicky', gain: 0.55, up: 0.55, modes: [[720, 0.45, 0.013], [1600, 0.3, 0.008]], noise: { a: 0.4, d: 0.006, low: 4200 }, click: { lead: 0.011, f: 4300, a: 1.1, d: 0.0035 } },
  silent: { name: 'Silent', gain: 0.3, up: 0.25, modes: [[190, 0.8, 0.014], [380, 0.4, 0.009]], noise: { a: 0.5, d: 0.009, low: 620 } },
};

/** One key sound as samples. `kind` is 'key', 'big' (space, enter, backspace) or 'up'. */
export function renderKey(id, kind, variant, rate) {
  const p = KEY_SOUNDS[id];
  let seed = variant * 7919 + kind.length * 131 + 17;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pitch = (kind === 'big' ? 0.74 : kind === 'up' ? 1.22 : 1) * (0.95 + rnd() * 0.1), long = kind === 'big' ? 1.35 : kind === 'up' ? 0.65 : 1;
  const out = new Float32Array(Math.ceil(rate * 0.2)), start = p.click ? p.click.lead : 0;
  const hits = [start, ...(kind === 'big' ? [start + 0.009 + rnd() * 0.004] : [])]; // Long keys touch down twice
  const phases = p.modes.map(() => rnd() * 0.6);
  const smooth = 1 - Math.exp((-2 * Math.PI * p.noise.low) / rate);
  let n1 = 0, n2 = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    n1 += (rnd() * 2 - 1 - n1) * smooth; n2 += (n1 - n2) * smooth;
    let v = 0;
    hits.forEach((at, k) => {
      const s = t - at;
      if (s < 0) return;
      const level = (k ? 0.35 : 1) * Math.min(1, s / 0.0006);
      p.modes.forEach(([f, a, d], m) => { v += level * a * Math.exp(-s / (d * long)) * Math.sin(2 * Math.PI * f * pitch * s + phases[m]); });
      v += level * p.noise.a * 3 * n2 * Math.exp(-s / (p.noise.d * long));
    });
    if (p.click) v += p.click.a * Math.exp(-t / p.click.d) * Math.sin(2 * Math.PI * p.click.f * (0.97 + pitch * 0.03) * t);
    out[i] = v * Math.min(1, (out.length - i) / (rate * 0.02));
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  const level = (p.gain * (kind === 'up' ? p.up : 1)) / peak;
  return out.map((v) => v * level);
}

const VARIANTS = 6;
const BIG = new Set([' ', 'Enter', 'Backspace', 'Tab']);
const SKIP = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Escape']);
let audio;
const buffers = new Map();

function play(id, kind, volume) {
  if (!KEY_SOUNDS[id] || !volume) return;
  audio ??= new AudioContext({ latencyHint: 'interactive' });
  if (audio.state === 'suspended') audio.resume();
  const variant = Math.floor(Math.random() * VARIANTS), key = `${id}/${kind}/${variant}`;
  if (!buffers.has(key)) {
    const b = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.2), audio.sampleRate);
    b.copyToChannel(renderKey(id, kind, variant, audio.sampleRate), 0);
    buffers.set(key, b);
  }
  const source = audio.createBufferSource(), gain = audio.createGain();
  source.buffer = buffers.get(key);
  gain.gain.value = (volume / 100) ** 1.5 * (0.88 + Math.random() * 0.12);
  source.connect(gain).connect(audio.destination);
  source.start();
}

/** Plays while someone types in `el`. `prefs()` returns { keySound, keyVolume }. */
export function typeSounds(el, prefs) {
  const silent = (e) => SKIP.has(e.key) || e.ctrlKey || e.metaKey;
  el.addEventListener('keydown', (e) => { if (!e.repeat && !silent(e)) play(prefs().keySound, BIG.has(e.key) ? 'big' : 'key', prefs().keyVolume); });
  el.addEventListener('keyup', (e) => { if (!silent(e)) play(prefs().keySound, 'up', prefs().keyVolume); });
}

/** A short burst of typing, to hear a sound before using it. */
export function previewKeys(id, volume) {
  [0, 120, 215, 340, 430, 580].forEach((ms, i) => {
    setTimeout(() => play(id, i === 5 ? 'big' : 'key', volume), ms);
    setTimeout(() => play(id, 'up', volume), ms + 70);
  });
}
