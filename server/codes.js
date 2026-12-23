import crypto from 'node:crypto';

const TEN_MINUTES = 10 * 60_000, HOUR = 60 * 60_000;
export const LIMITS = { ttl: TEN_MINUTES, attempts: 5, cooldown: 45_000, perHour: 5 };

export class CodeError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const cleanEmail = (v) => String(v ?? '').trim().toLowerCase();
const isEmail = (v) => v.length <= 254 && /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/.test(v);

/**
 * Emailed one-time codes for creating an account and resetting a password.
 * Codes live in memory, hashed, and are lost when the server restarts.
 * `accounts` and `sendMail` are passed in so the rules here can be tested alone.
 */
export function createCodes({ accounts, sendMail, now = Date.now, newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0'), log = console.error }) {
  const pending = new Map(), sends = new Map();
  const secret = crypto.randomBytes(32);
  const hash = (key, code) => crypto.createHmac('sha256', secret).update(`${key}:${code}`).digest();

  function sweep() {
    for (const [k, v] of pending) if (v.expires <= now()) pending.delete(k);
    for (const [k, v] of sends) if (v.at(-1) <= now() - HOUR) sends.delete(k);
  }
  function check(purpose, email) {
    if (!['signup', 'reset'].includes(purpose)) throw new CodeError('Unknown request.');
    if (!isEmail(email)) throw new CodeError('Check the email address. It does not look complete.');
  }

  return {
    /** The answer is the same whether or not the account exists, so addresses cannot be probed. */
    async request(purpose, rawEmail) {
      const email = cleanEmail(rawEmail);
      check(purpose, email);
      sweep();
      const recent = (sends.get(email) || []).filter((t) => t > now() - HOUR);
      if (recent.length && now() - recent.at(-1) < LIMITS.cooldown) throw new CodeError('A code was just sent. Wait a moment before asking for another.', 429);
      if (recent.length >= LIMITS.perHour) throw new CodeError('Too many codes for this email. Try again in an hour.', 429);
      sends.set(email, [...recent, now()]);

      const exists = Boolean(await accounts.find(email));
      const key = `${purpose}:${email}`;
      pending.delete(key);
      const usable = purpose === 'signup' ? !exists : exists;
      if (usable) {
        const code = newCode();
        pending.set(key, { hash: hash(key, code), expires: now() + LIMITS.ttl, left: LIMITS.attempts });
        // Not awaited: how long it takes would show whether the account exists.
        sendMail(purpose, email, code).catch((e) => { pending.delete(key); log(`Could not send the ${purpose} email:`, e.message); });
      } else if (purpose === 'signup') {
        sendMail('exists', email).catch((e) => log('Could not send the account notice:', e.message));
      }
    },

    async confirm({ purpose, email: rawEmail, code, password, name }) {
      const email = cleanEmail(rawEmail);
      check(purpose, email);
      if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new CodeError('Use 8 to 128 characters for your password.');
      const key = `${purpose}:${email}`, entry = pending.get(key);
      const wrong = new CodeError('That code is wrong or has expired. Check the newest email, or send a new code.');
      if (!entry || entry.expires <= now()) { pending.delete(key); throw wrong; }
      if (!crypto.timingSafeEqual(entry.hash, hash(key, String(code ?? '').trim()))) {
        if (--entry.left <= 0) pending.delete(key);
        throw wrong;
      }
      pending.delete(key); // One use, taken before any waiting so two requests cannot share it
      if (purpose === 'signup') await accounts.create({ email, password, name: String(name ?? '').trim().slice(0, 80) });
      else await accounts.setPassword(email, password);
    },
  };
}
