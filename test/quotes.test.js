import test from 'node:test';
import assert from 'node:assert/strict';
import { QUOTES, pickQuote } from '../public/js/quotes.js';

test('there are plenty of quotes, and each one is complete', () => {
  assert.ok(QUOTES.length >= 15, 'the pool should be big enough not to repeat much');
  for (const q of QUOTES) {
    assert.ok(q.text && q.text.length > 10, `a quote needs words: ${JSON.stringify(q)}`);
    assert.ok(q.by && q.by.length > 2, `a quote needs an author: ${JSON.stringify(q)}`);
  }
});

test('the same quote is never listed twice', () => {
  const texts = QUOTES.map((q) => q.text);
  assert.equal(new Set(texts).size, texts.length);
});

test('each visit gets a quote from the pool, and the pool is shuffled', () => {
  const picks = new Set();
  for (let i = 0; i < 40; i++) {
    const q = pickQuote();
    assert.ok(QUOTES.some((x) => x.text === q.text), 'the quote must come from the pool');
    picks.add(q.text);
  }
  assert.ok(picks.size > 1, 'different visits should mostly see different quotes');
});

test('every quote is reachable, and none is invented', () => {
  const seen = new Set();
  for (let i = 0; i < 300; i++) seen.add(pickQuote().text);
  assert.equal(seen.size, QUOTES.length);
  for (const text of seen) assert.ok(QUOTES.some((q) => q.text === text));
});
