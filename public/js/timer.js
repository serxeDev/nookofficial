import { store, add } from './store.js';
import { toast } from './ui.js';

const KEY = 'nook:timer';
const LABELS = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const listeners = new Set();
const lengthOf = (mode) => store.prefs.pomodoro[mode] * 60000;

const state = { mode: 'focus', running: false, endsAt: 0, remaining: 25 * 60000, length: 25 * 60000, round: 1, taskId: '' };
try { Object.assign(state, JSON.parse(localStorage.getItem(KEY))); } catch {}

const emit = () => listeners.forEach((fn) => fn());
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} emit(); };

let audio;
function chime(notes) {
  const volume = store.prefs.settings.volume / 100;
  if (!volume) return;
  audio ??= new AudioContext();
  audio.resume();
  notes.forEach((freq, i) => {
    const t = audio.currentTime + 0.05 + i * 0.22, osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = 'triangle'; osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume * 0.35, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    osc.connect(gain).connect(audio.destination);
    osc.start(t); osc.stop(t + 1.4);
  });
}

function logFocus(ms, endedAt) {
  const minutes = Math.round(ms / 60000);
  if (minutes < 1 || !store.user) return;
  // The id comes from the end time, so two open tabs record one session, not two.
  add('sessions', { id: `focus-${endedAt}`, minutes, endedAt, taskId: state.taskId });
}

function enter(mode, run) {
  state.mode = mode;
  state.length = state.remaining = lengthOf(mode);
  state.running = run;
  state.endsAt = run ? Date.now() + state.remaining : 0;
  save();
}

function finish() {
  const p = store.prefs.pomodoro, wasFocus = state.mode === 'focus', endedAt = state.endsAt;
  const stale = Date.now() - endedAt > 60000; // The app was closed when it ended
  if (wasFocus) logFocus(state.length, endedAt);
  const longNext = state.round >= p.every;
  const next = wasFocus ? (longNext ? 'long' : 'short') : 'focus';
  if (!wasFocus) state.round = state.mode === 'long' ? 1 : state.round + 1;
  // Auto play keeps the whole round going without waiting for a press.
  const auto = p.autoPlay || (wasFocus ? p.autoBreak : p.autoFocus);
  enter(next, !stale && auto);
  if (stale) return;
  chime(wasFocus ? [659, 523, 392] : [392, 523, 659]);
  const message = wasFocus ? 'Focus session finished. Time for a break.' : 'Break is over. Ready to focus?';
  toast(message);
  if (store.prefs.settings.notify && 'Notification' in window && Notification.permission === 'granted') new Notification('Nook', { body: message });
}

export const timer = {
  state, LABELS,
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  length: () => state.length,
  label: () => LABELS[state.mode],
  progress: () => 1 - state.remaining / state.length,
  text() { const s = Math.ceil(state.remaining / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; },
  /** What the character should be doing. */
  activity: () => (state.mode !== 'focus' ? 'break' : state.running ? 'focus' : 'idle'),
  toggle() {
    state.running = !state.running;
    if (state.running) { state.endsAt = Date.now() + state.remaining; audio ??= new AudioContext(); audio.resume(); }
    save();
  },
  reset() { enter(state.mode, false); },
  skip() {
    if (state.mode === 'focus') logFocus(state.length - state.remaining, Date.now());
    else state.round = state.mode === 'long' ? 1 : state.round + 1;
    const next = state.mode !== 'focus' ? 'focus' : state.round >= store.prefs.pomodoro.every ? 'long' : 'short';
    enter(next, next === 'focus' ? store.prefs.pomodoro.autoFocus : store.prefs.pomodoro.autoBreak);
  },
  go(mode) { if (mode !== state.mode) enter(mode, false); },
  setTask(id) { state.taskId = id; save(); },
  testSound: () => chime([523, 659]),
  /** New lengths apply straight away, unless a session is already under way. */
  refresh() {
    if (!state.running && state.remaining === state.length && state.length !== lengthOf(state.mode)) enter(state.mode, false);
  },
};

setInterval(() => {
  if (!state.running || !store.user) return;
  const left = state.endsAt - Date.now();
  if (left <= 0) return finish();
  const before = Math.ceil(state.remaining / 1000);
  state.remaining = left;
  if (Math.ceil(left / 1000) !== before) emit();
}, 200);
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { Object.assign(state, JSON.parse(e.newValue)); emit(); } });
