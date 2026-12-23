/**
 * Sounds for clicks and hovers.
 *
 * Short, quiet and generated in code, in the same spirit as the typing sounds.
 * Nothing plays while the setting is off. The browser only lets us make a
 * sound after the first click, so the hover sound joins in after that.
 */

/** Each sound is a short body tone with a little noise on the front for edge. */
const SOUNDS = {
  click: { f: 640, d: 0.055, gain: 0.45, type: 'triangle', edge: 2600, noise: 0.55 },
  hover: { f: 1240, d: 0.03, gain: 0.12, type: 'sine', edge: 5200, noise: 0.1 },
};

/** Things you can press, so each one can have its own little sound. */
const PRESSABLE = 'button, a[href], summary, label:has(input), input[type="checkbox"], input[type="radio"], [role="switch"], [role="tab"]';

let audio;

function context() {
  audio ??= new AudioContext({ latencyHint: 'interactive' });
  if (audio.state === 'suspended') audio.resume();
  return audio;
}

/** A very short burst of noise, which gives a click its edge. */
function edge(ctx, t, p, level) {
  const len = Math.ceil(ctx.sampleRate * 0.02);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = p.edge;
  const gain = ctx.createGain();
  gain.gain.value = level * p.noise * 0.4;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

/** Plays one sound. `volume` runs from 0 to 100. */
export function playUiSound(name, volume = 60) {
  const p = SOUNDS[name];
  if (!p || !volume) return;
  try {
    const ctx = context();
    const t = ctx.currentTime + 0.001;
    const level = (volume / 100) ** 1.5;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = p.type;
    osc.frequency.setValueAtTime(p.f * (0.97 + Math.random() * 0.06), t);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level * p.gain, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + p.d);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + p.d + 0.02);
    if (p.noise) edge(ctx, t, p, level);
  } catch { /* This browser will not make a sound this time */ }
}

/**
 * Watches the page for clicks and hovers on things you can press.
 * `prefs()` returns { on, volume }.
 */
export function installUiSounds(prefs) {
  let last = null, lastAt = 0;
  const target = (e) => e.target?.closest?.(PRESSABLE) || null;

  addEventListener('pointerdown', (e) => {
    if (!target(e)) return;
    const s = prefs();
    if (s.on) playUiSound('click', s.volume);
  });

  addEventListener('pointerover', (e) => {
    const el = target(e);
    if (!el || el === last) return;
    last = el;
    const now = performance.now();
    if (now - lastAt < 70) return; // Moving fast over many things would be a racket
    lastAt = now;
    const s = prefs();
    if (s.on) playUiSound('hover', s.volume);
  });

  addEventListener('pointerout', (e) => {
    const el = target(e);
    // Only forget the last one when the pointer really left it.
    if (el && el === last && !el.contains(e.relatedTarget)) last = null;
  });
}
