/**
 * The quotes on the loading screen.
 *
 * A different one is shown each time the app opens, so the wait feels like
 * part of the app rather than a spinner. The order is shuffled for each
 * visitor, but the same quote stays put for the whole visit.
 */

/** Quotes about making things, working slowly and getting on with it. */
export const QUOTES = [
  { text: 'Simplicity is the ultimate sophistication.', by: 'Leonardo da Vinci' },
  { text: 'It always seems impossible until it is done.', by: 'Nelson Mandela' },
  { text: 'The best way to predict the future is to invent it.', by: 'Alan Kay' },
  { text: 'A room without books is like a body without a soul.', by: 'Marcus Tullius Cicero' },
  { text: 'Start where you are. Use what you have. Do what you can.', by: 'Arthur Ashe' },
  { text: 'Well begun is half done.', by: 'Aristotle' },
  { text: 'Make it work, make it right, make it fast.', by: 'Kent Beck' },
  { text: 'Everything you can imagine is real.', by: 'Pablo Picasso' },
  { text: 'Little by little, a little becomes a lot.', by: 'Tanzanian proverb' },
  { text: 'The secret of getting ahead is getting started.', by: 'Mark Twain' },
  { text: 'Done is better than perfect.', by: 'Sheryl Sandberg' },
  { text: 'What you do every day matters more than what you do once in a while.', by: 'Gretchen Rubin' },
  { text: 'Slow is smooth, and smooth is fast.', by: 'Proverb' },
  { text: 'The journey of a thousand miles begins with one step.', by: 'Lao Tzu' },
  { text: 'Simplicity is the soul of efficiency.', by: 'Austin Freeman' },
  { text: 'Design is how it works, not only how it looks.', by: 'Steve Jobs' },
  { text: 'Perfection is achieved when there is nothing left to take away.', by: 'Antoine de Saint-Exupery' },
  { text: 'A goal without a plan is just a wish.', by: 'Antoine de Saint-Exupery' },
  { text: 'Quiet the mind, and the soul will speak.', by: 'Ma Jaya Sati Bhagavati' },
  { text: 'The only way to do great work is to love what you do.', by: 'Steve Jobs' },
  { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', by: 'James Clear' },
  { text: 'Order your soul. Reduce your wants.', by: 'Augustine' },
  { text: 'Everything is practice.', by: 'Morihei Ueshiba' },
];

/** Fisher and Yates, so every visitor gets their own order. */
function shuffle(list) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Picks the quote for this visit. The same one is used every time the loading
 * screen shows again in the same visit.
 */
export function pickQuote() {
  return shuffle(QUOTES)[0];
}
