const ALLOWED = new Set(['DIV', 'P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'UL', 'OL', 'LI']);

/** Rebuilds note HTML from a short list of plain tags. Everything else keeps only its text. */
export function sanitise(html, asString = false) {
  const out = document.createElement('div');
  (function copy(from, to) {
    for (const n of from.childNodes) {
      if (n.nodeType === 3) { to.append(n.data); continue; }
      if (n.nodeType !== 1 || ['SCRIPT', 'STYLE'].includes(n.tagName)) continue;
      if (!ALLOWED.has(n.tagName)) { copy(n, to); continue; }
      const el = document.createElement(n.tagName);
      if (n.tagName === 'UL' && n.dataset.list === 'check') el.dataset.list = 'check';
      if (n.tagName === 'LI' && n.dataset.done) el.dataset.done = '1';
      to.append(el);
      copy(n, el);
    }
  })(new DOMParser().parseFromString(html, 'text/html').body, out);
  if (asString) return out.innerHTML;
  const fragment = document.createDocumentFragment();
  fragment.append(...out.childNodes);
  return fragment;
}

/** Notes written before formatting existed are plain text: one block for each line. */
export function fromText(text = '') {
  if (!text) return '';
  const box = document.createElement('div');
  for (const line of text.split('\n')) { const d = document.createElement('div'); d.append(line || document.createElement('br')); box.append(d); }
  return box.innerHTML;
}
