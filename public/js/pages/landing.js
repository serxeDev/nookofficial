import { store } from '../store.js';
import { h, icon } from '../ui.js';
import { loader, loaderDone, whenReady } from '../loader.js';
import { timer } from '../timer.js';
import { creditBar } from './credits.js';
import { installButton } from '../install.js';

const FEATURES = [
  { ico: 'board', title: 'A board that moves', body: 'Drag cards between To do, In progress, Review and Done. Give each one a due date, a priority and a label.' },
  { ico: 'pen', title: 'Notes that look written', body: 'Type as usual and it comes out in handwriting, on ruled or grid paper. Save any page as a PNG or a PDF.' },
  { ico: 'link', title: 'Links, in groups', body: 'Put the sites you open together in one group. One click opens every one of them in its own tab.' },
  { ico: 'clock', title: 'A timer with a room', body: 'Pomodoro sessions and breaks that run by themselves. Your character sits at the desk while you work.' },
  { ico: 'layers', title: 'A room of your own', body: 'Walls, floor, blanket, desk, light and a cat. Change the colours and the weather outside the window.' },
  { ico: 'shield', title: 'Yours, and only yours', body: 'Sign in and your work follows you between devices. Or keep it on this device, in your own browser.' },
];

const STEPS = [
  { title: 'Open it and start', body: 'There is no account to make. Everything lives in your browser, so Nook opens the moment you press the button.' },
  { title: 'Gather your work', body: 'Tasks on the board, notes on paper, links in groups. Everything sits in the same place, and it saves as you type.' },
  { title: 'Start a focus session', body: 'Press start and the room wakes up. The dots fill as the session goes on, and the focus minutes land on your week.' },
  { title: 'Take it with you', body: 'Everything syncs to your account. Export a backup whenever you like, and import it on another computer in one step.' },
];

const FAQS = [
  { q: 'Do I need an account?', a: 'No. "Use on this device" opens Nook straight away and keeps everything in your browser. An account is what lets your work follow you to another device.' },
  { q: 'Where is my data kept?', a: 'In this browser, on this device. Nothing is sent to any server, and no account is needed.' },
  { q: 'Does it work on a phone?', a: 'Yes. On small screens the navigation moves to the bottom of the screen and the room shrinks into a corner.' },
  { q: 'Can I use it without a connection?', a: 'Yes. After the first visit a full copy is saved on your computer, so every page, the timer and the room open offline. You can also install Nook, so it has its own window and icon.' },
  { q: 'How do I move my work to another computer?', a: 'Export a backup from Settings. It writes one JSON file. Import that file on the other machine and everything is back.' },
  { q: 'Is it free?', a: 'Yes. Nook is free and self hosted. Run it on your own machine and change it however you like.' },
];

/** The wordmark, used in the landing header and the footer. */
const wordmark = (tag = 'a', attrs = {}) => h(tag, { class: 'font-dots font-black text-2xl tracking-tight', ...attrs }, 'nook');

/** A chip of small facts under the hero. */
const chip = (text) => h('span', { class: 'landing-chip' }, text);

export function landing(root, anchor = '') {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || store.prefs.settings.reduceMotion;

  // The hero holds a live copy of the room, so the page shows what it is about.
  const roomBox = h('div', { class: 'landing-room', role: 'img', 'aria-label': 'A cozy room with a desk, a bed, a lamp and a cat' });
  let room = null;

  const open = { href: '/dashboard', label: store.user ? 'Open your dashboard' : 'Open Nook' };
  const second = store.user
    ? { href: '/settings', label: 'Back up your data' }
    : { href: '/dashboard', label: 'Open Nook' };

  const session = h('span', { class: 'landing-session' });
  const paintSession = () => {
    const live = timer.state.running || timer.state.remaining < timer.length();
    session.textContent = live ? `${timer.text()} ${timer.label().toLowerCase()}` : '';
    session.hidden = !live;
  };

  const section = (id, kicker, title, body, ...content) => h('section', { id, class: 'landing-section' },
    h('div', { class: 'landing-wrap' },
      h('div', { class: 'landing-heading' },
        h('p', { class: 'landing-kicker' }, kicker),
        h('h2', { class: 'text-3xl font-semibold' }, title),
        body && h('p', { class: 'text-soft mt-3 max-w-2xl' }, body)),
      ...content));

  const features = section('features', 'What is inside', 'Everything you need, and nothing you do not',
    'Nook is a small set of tools that share one place and one set of habits. No menus to hunt through.',
    h('div', { class: 'landing-grid mt-10' }, FEATURES.map((f) => h('article', { class: 'card landing-tile' },
      h('span', { class: 'landing-ico' }, icon(f.ico)),
      h('h3', { class: 'text-lg font-semibold' }, f.title),
      h('p', { class: 'text-soft text-sm leading-relaxed' }, f.body)))));

  const how = section('how', 'How it works', 'Four steps and you are working',
    'Nothing here needs a manual. Here is the whole of it.',
    h('ol', { class: 'landing-steps mt-10' }, STEPS.map((s, i) => h('li', { class: 'landing-step' },
      h('span', { class: 'landing-step-n' }, String(i + 1)),
      h('div', {}, h('h3', { class: 'text-lg font-semibold' }, s.title), h('p', { class: 'text-soft text-sm leading-relaxed mt-1.5' }, s.body))))));

  const faq = section('faq', 'Questions', 'The things people ask',
    null,
    h('div', { class: 'landing-faq mt-10' }, FAQS.map((f) => h('details', { class: 'landing-q' },
      h('summary', {}, h('span', {}, f.q), h('span', { class: 'landing-plus', 'aria-hidden': 'true' }, '+')),
      h('p', { class: 'text-soft text-sm leading-relaxed' }, f.a)))));

  // The person at their computer, in the bottom right corner
  const deskBox = h('div', { class: 'landing-desk', role: 'img', 'aria-label': 'A person typing at a desk with a computer' });
  let desk = null;

  const footer = h('footer', { class: 'landing-footer' }, h('div', { class: 'landing-wrap' }, h('div', { class: 'landing-foot-text' },
    h('div', { class: 'flex flex-wrap items-center justify-between gap-6' },
      h('div', { class: 'flex items-center gap-4' }, wordmark('span'), h('p', { class: 'text-sm text-muted' }, 'Tasks, notes, links and a room to work in.')),
      h('nav', { class: 'flex flex-wrap gap-4 text-sm' },
        h('a', { href: '/dashboard', class: 'text-soft hover:underline' }, 'Dashboard'),
        h('a', { href: '/tasks', class: 'text-soft hover:underline' }, 'Tasks'),
        h('a', { href: '/notes', class: 'text-soft hover:underline' }, 'Notes'),
        h('a', { href: '/links', class: 'text-soft hover:underline' }, 'Links'),
        h('a', { href: '/pomodoro', class: 'text-soft hover:underline' }, 'Pomodoro'),
        h('a', { href: '/settings', class: 'text-soft hover:underline' }, 'Settings'))),
    h('div', { class: 'flex flex-wrap items-center justify-between gap-6 mt-10 pt-8 border-t border-line' },
      h('p', { class: 'text-xs text-muted' }, 'Your data stays yours.')))), deskBox);

  const hero = h('section', { class: 'landing-hero' }, h('div', { class: 'landing-wrap landing-hero-grid' },
    h('div', { class: 'landing-copy' },
      h('h1', { class: 'landing-title' }, 'A quiet corner of the internet for your work'),
      h('p', { class: 'landing-lede' }, 'Tasks on a board. Notes that look written. Links in one place. A pomodoro timer with a room to sit in. Nook keeps it all together, and stays out of the way.'),
      h('div', { class: 'flex flex-wrap gap-3 mt-8' },
        h('a', { href: open.href, class: 'btn btn-solid !min-h-12 !px-6 !text-base' }, open.label),
        h('a', { href: second.href, class: 'btn !min-h-12 !px-6 !text-base' }, second.label),
        installButton('!min-h-12 !px-6 !text-base')),
      h('div', { class: 'mt-7' }, creditBar()),
      h('div', { class: 'flex flex-wrap gap-2 mt-8' }, chip('No account needed'), chip('Works offline'), chip('Your data in one file'), chip('Backup and restore'))),
    h('div', { class: 'landing-stage' }, roomBox, session)));

  // The section links scroll down the landing page instead of going to another address.
  const jump = (id) => (e) => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); };

  const header = h('header', { class: 'landing-header' }, h('div', { class: 'landing-wrap flex items-center justify-between gap-6' },
    wordmark('a', { href: '/', 'aria-label': 'Nook, home' }),
    h('nav', { class: 'hidden sm:flex items-center gap-6 text-sm' },
      h('a', { href: '#features', class: 'text-soft hover:underline', onclick: jump('features') }, 'Features'),
      h('a', { href: '#how', class: 'text-soft hover:underline', onclick: jump('how') }, 'How it works'),
      h('a', { href: '#faq', class: 'text-soft hover:underline', onclick: jump('faq') }, 'FAQ'),
      h('a', { href: '/dashboard', class: 'btn' }, 'Open Nook'))));

  root.replaceChildren(h('div', { class: 'landing page-in' }, header, hero, features, how, faq, footer));

  // Sections fade up as they come into view.
  let io = null;
  if (!still) {
    io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -10% 0px' });
    root.querySelectorAll('.landing-section, .landing-tile, .landing-step').forEach((el) => { el.classList.add('reveal'); io.observe(el); });
  }

  // Build the room once the page is on screen, so the page shows straight away.
  const loadRoom = async () => {
    const shown = loader('Building your room');
    try {
      const { createRoom } = await import('../room/room.js');
      room = createRoom(roomBox);
      room.customise(store.prefs.room);
      room.setActivity(timer.activity());
      room.setVisible(roomSeen);
    } catch (e) {
      console.error(e);
      roomBox.replaceChildren(h('p', { class: 'text-sm text-muted p-6' }, 'The 3D room needs WebGL, which this browser has turned off.'));
    } finally {
      if (shown) loaderDone();
    }
  };
  loadRoom();

  // The 3D pictures only move while they are on screen, and the desk is not built until it is nearly there.
  let roomSeen = true, gone = false, asked = false;
  const loadDesk = async () => {
    asked = true;
    try {
      const { createRoom } = await import('../room/room.js');
      if (gone) return;
      desk = createRoom(deskBox, { deskOnly: true });
      desk.customise(store.prefs.room);
      desk.setActivity('focus');
      desk.setStill(still);
      desk.setVisible(true);
    } catch (e) { console.error(e); deskBox.remove(); }
  };
  const watch3d = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.target === roomBox) { roomSeen = e.isIntersecting; room?.setVisible(roomSeen); }
      else if (desk) desk.setVisible(e.isIntersecting); else if (e.isIntersecting && !asked) loadDesk();
    }
  }, { rootMargin: '300px 0px' });
  watch3d.observe(roomBox); watch3d.observe(deskBox);

  const offTimer = timer.on(paintSession);
  paintSession();

  // The overlay holds the page still, so the scroll has to wait for it.
  if (anchor) whenReady().then(() => document.getElementById(anchor)?.scrollIntoView({ block: 'start' }));

  return () => {
    offTimer();
    io?.disconnect();
    gone = true;
    watch3d.disconnect();
    room?.dispose();
    desk?.dispose();
    room = desk = null;
  };
}
