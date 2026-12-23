import { store, auth } from '../store.js';
import { h, button, labelled } from '../ui.js';

const ERRORS = {
  'auth/invalid-credential': 'That email and password do not match an account.',
  'auth/invalid-email': 'Check the email address. It does not look complete.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/too-many-requests': 'Too many attempts. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'No connection to Firebase. Check your internet and try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/operation-not-allowed': 'This sign-in method is turned off. Enable it in Firebase console, under Authentication > Sign-in method.',
  'auth/configuration-not-found': 'Authentication is not set up yet. In Firebase console, open Authentication and choose Get started.',
  'auth/unauthorized-domain': 'This address is not allowed yet. Add it in Firebase console, under Authentication > Settings > Authorized domains.',
};
const COPY = {
  signin: { intro: 'Your tasks, notes and links, with a warm room to work in.', submit: 'Sign in' },
  signup: { intro: 'Create an account. We will email you a code to confirm it.', submit: 'Email me a code' },
  reset: { intro: 'Forgot your password? We will email you a code to set a new one.', submit: 'Email me a code' },
};
const RESEND = 45;

export function login(root) {
  const cloud = store.mode === 'firebase';
  let view = 'signin', email = '', ticking = null;

  const field = (props) => h('input', { class: 'field', required: true, ...props });
  const newPassword = () => field({ type: 'password', minlength: 8, maxlength: 128, autocomplete: 'new-password' });

  function frame(intro, ...body) {
    clearInterval(ticking);
    root.replaceChildren(h('main', { class: 'min-h-dvh grid lg:grid-cols-[minmax(0,34rem)_1fr] page-in' },
      h('div', { class: 'bg-bg/90 border-r border-line px-6 sm:px-14 py-12 flex flex-col justify-center gap-7' },
        h('div', {}, h('p', { class: 'font-dots font-black text-6xl mb-3' }, 'nook'), h('h1', { class: 'text-soft text-lg' }, intro)), ...body)));
    root.querySelector('input')?.focus({ preventScroll: true });
  }

  /** A form with one message line that shows errors and locks while it works. */
  function form(submitText, onsubmit, ...fields) {
    const message = h('p', { class: 'text-sm min-h-5', role: 'alert' });
    const submit = button(submitText, null, { type: 'submit', kind: 'btn-solid w-full' });
    const attempt = async (fn) => {
      message.textContent = '';
      submit.disabled = true;
      try { await fn(); }
      catch (e) { if (!['auth/popup-closed-by-user', 'auth/cancelled-popup-request'].includes(e.code)) message.textContent = ERRORS[e.code] || e.message; }
      submit.disabled = false;
    };
    const el = h('form', { class: 'grid gap-4', onsubmit(e) { e.preventDefault(); attempt(onsubmit); } }, ...fields, submit, message);
    return { el, attempt, message };
  }
  const go = (next) => { view = next; start(); };

  function start() {
    const mail = field({ type: 'email', autocomplete: 'email', value: email, oninput: (e) => { email = e.target.value; } });
    const name = h('input', { class: 'field', autocomplete: 'name', maxlength: 80 });
    const password = field({ type: 'password', autocomplete: 'current-password' });
    const f = view === 'signin'
      ? form(COPY.signin.submit, () => auth.signIn(email.trim(), password.value), labelled('Email', mail), labelled('Password', password))
      : form(COPY[view].submit, async () => { await auth.requestCode(view, email); enterCode(name.value); }, view === 'signup' && labelled('Name', name), labelled('Email', mail));

    frame(COPY[view].intro, cloud && f.el,
      cloud && h('div', { class: 'grid gap-2 -mt-4' },
        view !== 'reset' && button('Continue with Google', () => f.attempt(auth.google), { kind: 'w-full' }),
        h('div', { class: 'flex flex-wrap justify-between' },
          view === 'signin'
            ? [button('Create account', () => go('signup'), { kind: 'btn-quiet -ml-4' }), button('Forgot password', () => go('reset'), { kind: 'btn-quiet -mr-4' })]
            : button('Back to sign in', () => go('signin'), { kind: 'btn-quiet -ml-4' })),
        view !== 'signin' && h('p', { class: 'text-xs text-muted' }, 'Protected by reCAPTCHA. Google\'s ',
          h('a', { class: 'underline', href: 'https://policies.google.com/privacy', target: '_blank', rel: 'noopener' }, 'Privacy Policy'), ' and ',
          h('a', { class: 'underline', href: 'https://policies.google.com/terms', target: '_blank', rel: 'noopener' }, 'Terms'), ' apply.')),
      view === 'signin' && h('div', { class: 'border-t border-line pt-6 grid gap-3' },
        h('p', { class: 'text-sm text-muted' }, cloud ? 'No account? Your work can stay in this browser only.' : 'Firebase is not connected. Add your keys to .env for accounts and sync.'),
        button('Use on this device', auth.local, { kind: cloud ? 'w-full' : 'btn-solid w-full' })));
  }

  function enterCode(name) {
    const purpose = view;
    const code = field({ class: 'field font-dots font-black !text-3xl tracking-[.4em] text-center', inputmode: 'numeric', autocomplete: 'one-time-code', pattern: '[0-9]{6}', maxlength: 6, title: 'The 6 digits from the email',
      oninput: (e) => { e.target.value = e.target.value.replace(/\D/g, ''); } });
    const password = newPassword();
    const f = form(purpose === 'signup' ? 'Create account' : 'Save password and sign in',
      () => auth.confirmCode({ purpose, email, code: code.value, password: password.value, name }),
      labelled('6-digit code', code), labelled(purpose === 'signup' ? 'Password (at least 8 characters)' : 'New password (at least 8 characters)', password));
    const again = button('', () => f.attempt(async () => { await auth.requestCode(purpose, email); countdown(); f.message.textContent = 'A new code is on its way. The old one no longer works.'; }), { kind: 'btn-quiet -mr-4' });
    const countdown = () => {
      clearInterval(ticking);
      let left = RESEND;
      const paint = () => { again.disabled = left > 0; again.textContent = left > 0 ? `Send again in ${left}s` : 'Send a new code'; if (left-- <= 0) clearInterval(ticking); };
      paint();
      ticking = setInterval(paint, 1000);
    };
    frame(`If ${email.trim()} can be used here, an email is on its way. It can take a minute, so check spam too.`, f.el,
      h('div', { class: 'flex flex-wrap justify-between -mt-4' }, button('Use another email', start, { kind: 'btn-quiet -ml-4' }), again));
    countdown();
  }

  start();
  return () => clearInterval(ticking);
}
