import { store, setPrefs, DEFAULTS } from '../store.js';
import { h, button, select, segmented, toast } from '../ui.js';
import { timer } from '../timer.js';
import { dataTools } from './data.js';
import { playUiSound } from '../ui-sounds.js';
import { creditBar } from './credits.js';
import { installControl, offlineStatus } from '../install.js';

export function settings(root) {
  const set = (k) => (v) => setPrefs('settings', { [k]: v });
  const draw = () => {
    const s = store.prefs.settings;
    const u = store.prefs.ui;
    const p = store.prefs.pomodoro;
    const setP = (k) => (v) => setPrefs('pomodoro', { [k]: v });
    let n = 0;
    const row = (title, note, control) => {
      const id = `s${n++}`;
      const target = control.matches('input,select') ? control : null;
      target?.setAttribute('aria-labelledby', id);
      return h('div', { class: 'flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4 border-b border-line last:border-0' },
        h('div', { class: 'flex-1 min-w-56' }, h('p', { id, class: 'font-medium' }, title), h('p', { class: 'text-sm text-muted' }, note)), control);
    };
    const toggle = (k, onchange) => h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: s[k], onchange: (e) => (onchange || set(k))(e.target.checked, e.target) });
    const slider = (k, after) => h('input', { type: 'range', min: 0, max: 100, step: 5, value: s[k], class: '!w-52', onchange: (e) => { set(k)(Number(e.target.value)); after?.(); } });
    const notify = async (on, input) => {
      if (on) {
        const allowed = 'Notification' in window && (await Notification.requestPermission()) === 'granted';
        if (!allowed) { input.checked = false; toast('Your browser is blocking notifications for this site. Allow them in the address bar, then try again.'); return; }
      }
      set('notify')(on);
    };
    const group = (title, ...rows) => h('section', { class: 'card !py-2' }, h('h2', { class: 'font-semibold text-lg pt-3' }, title), ...rows);
    root.replaceChildren(h('div', { class: 'max-w-3xl mx-auto px-5 py-8 grid gap-6' },
      h('div', { class: 'flex items-center justify-between gap-4' }, h('h1', { class: 'text-3xl font-semibold' }, 'Settings'),
        button('Reset to defaults', () => { setPrefs('settings', DEFAULTS.settings); draw(); toast('Settings are back to their defaults.'); }, { ico: 'reset' })),
      group('Appearance',
        row('Dotted background', 'The faint pattern of dots behind everything.', toggle('dots')),
        row('Drifting dots', 'Let the background pattern move slowly.', toggle('drift')),
        row('Text size', 'Scales the whole interface.', segmented([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large']], s.textSize, set('textSize'), 'Text size')),
        row('Spacing', 'Compact fits more on screen.', segmented([['comfortable', 'Comfortable'], ['compact', 'Compact']], s.density, set('density'), 'Spacing')),
        row('Reduce motion', 'Stops animation here and in the 3D room.', toggle('reduceMotion'))),
      group('Behaviour',
        row('Open Nook on', 'The page the installed app shows first.', select([['dashboard', 'Dashboard'], ['tasks', 'Tasks'], ['notes', 'Notes'], ['links', 'Links'], ['pomodoro', 'Pomodoro']], s.startPage, set('startPage'), { class: 'field !w-52' })),
        row('Clock', 'Used on the dashboard.', segmented([['12', '12-hour'], ['24', '24-hour']], s.clock, set('clock'), 'Clock')),
        row('Ask before deleting', 'Confirm before tasks, notes and links are removed.', toggle('confirmDelete'))),
      group('Alerts',
        row('Sound volume', 'The chime when a session ends. Set to zero to mute.', slider('volume', () => timer.testSound())),
        row('Desktop notifications', 'Tell me when a session ends, even in another tab.', toggle('notify', notify))),
      group('Timer',
        row('Clock size', 'How big the countdown is on the timer page.', segmented([['small', 'Small'], ['medium', 'Medium'], ['large', 'Large'], ['huge', 'Huge']], p.timerSize, setP('timerSize'), 'Clock size')),
        row('Keep going on its own', 'Move to the next session by yourself, without waiting for a press.', h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: p.autoPlay,
          onchange: (e) => setPrefs('pomodoro', { autoPlay: e.target.checked }) }))),
      group('Clicks and hovers',
        row('Interface sounds', 'A soft sound when you press a button or point at one.', h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: u.on,
          onchange: (e) => { setPrefs('ui', { on: e.target.checked }); if (e.target.checked) playUiSound('click', store.prefs.ui.volume); } })),
        row('Click and hover volume', 'How loud the interface sounds are.', h('input', { type: 'range', min: 0, max: 100, step: 5, value: u.volume, class: '!w-52',
          onchange: (e) => { setPrefs('ui', { volume: Number(e.target.value) }); playUiSound('click', store.prefs.ui.volume); } }))),
      group('On this computer',
        row('Install Nook', 'Gives it its own window and icon, like any other app.', installControl()),
        row('Works without internet', 'A full copy of Nook is saved here, so it opens offline.', offlineStatus())),
      group('Your data',
        h('div', { class: 'py-4' }, dataTools())),
      h('section', { class: 'card !py-2' }, h('h2', { class: 'font-semibold text-lg pt-3' }, 'About'),
        h('div', { class: 'flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-4' },
          h('div', { class: 'flex-1 min-w-56' }, h('p', { class: 'font-medium' }, 'Nook'), h('p', { class: 'text-sm text-muted' }, 'Version and who made it.')),
          creditBar()))));
  };
  draw();
}
