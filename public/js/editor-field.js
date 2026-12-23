import { h, icon } from './ui.js';
import { toFragment } from './pages/rich-text.js';

/**
 * A small rich text field.
 *
 * It holds bold, italic, underline, strikethrough and three kinds of list, the
 * same set the notes page uses. The text is kept as HTML, but only the safe
 * tags ever reach it.
 */

const COMMANDS = {
  bold: { label: 'Bold (Ctrl+B)', html: 'B', run: () => document.execCommand('bold') },
  italic: { label: 'Italic (Ctrl+I)', html: 'I', run: () => document.execCommand('italic') },
  underline: { label: 'Underline (Ctrl+U)', html: 'U', run: () => document.execCommand('underline') },
  strike: { label: 'Strikethrough', html: 'S', run: () => document.execCommand('strikeThrough') },
  bullet: { label: 'Bullet list', ico: 'bullets', run: () => list('bullet') },
  number: { label: 'Numbered list', ico: 'numbers', run: () => list('number') },
  check: { label: 'Checklist', ico: 'checks', run: () => list('check') },
};

/** Which list the cursor is in right now. */
function listKind(area) {
  const node = getSelection().anchorNode;
  const li = (node?.nodeType === 1 ? node : node?.parentElement)?.closest('li');
  if (!li || !area.contains(li)) return null;
  const list = li.parentElement;
  if (list.tagName === 'OL') return 'number';
  return list.dataset.list === 'check' ? 'check' : 'bullet';
}

/** Puts the cursor in a list of the wanted kind, or takes it out again. */
function list(area, kind) {
  const now = listKind(area);
  if (kind === now) { document.execCommand(kind === 'number' ? 'insertOrderedList' : 'insertUnorderedList'); return; }
  if (kind === 'number') {
    if (now) getSelection().anchorNode?.parentElement?.closest('li')?.parentElement?.removeAttribute('data-list');
    document.execCommand('insertOrderedList');
    return;
  }
  if (now !== 'bullet' && now !== 'check') document.execCommand('insertUnorderedList');
  const list = getSelection().anchorNode?.nodeType === 1
    ? getSelection().anchorNode.closest('li')?.parentElement
    : getSelection().anchorNode?.parentElement?.closest('li')?.parentElement;
  if (!list) return;
  if (kind === 'check') list.dataset.list = 'check';
  else { delete list.dataset.list; [...list.children].forEach((li) => delete li.dataset.done); }
}

/**
 * Builds the field. `onchange(value)` is called with the HTML whenever the
 * text changes, and `value()` gives it back.
 */
export function richField({ value: initial = '', placeholder = 'Description', onchange = () => {}, label = 'Description', minHeight = '8rem' } = {}) {
  const area = h('div', {
    class: 'rich-area', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true',
    'aria-label': label, spellcheck: 'true', 'data-placeholder': placeholder,
    style: `min-height:${minHeight}`,
  });
  area.append(toFragment(initial));

  const tools = {};
  const tool = (key, content) => (tools[key] = h('button', {
    type: 'button', class: 'tool', 'aria-label': COMMANDS[key].label, title: COMMANDS[key].label, 'aria-pressed': 'false',
    onmousedown: (e) => e.preventDefault(),
    onclick() { area.focus(); COMMANDS[key].run(); showState(); onchange(value()); },
  }, content));

  const showState = () => {
    const inside = area.contains(getSelection().anchorNode);
    const kind = inside ? listKind(area) : null;
    for (const k of ['bold', 'italic', 'underline', 'strike']) tools[k].setAttribute('aria-pressed', String(inside && document.queryCommandState(k)));
    for (const k of ['bullet', 'number', 'check']) tools[k].setAttribute('aria-pressed', String(kind === k));
  };

  const divider = () => h('span', { class: 'w-px self-stretch my-1.5 bg-white/15' });

  const bar = h('div', { class: 'rich-tools', role: 'toolbar', 'aria-label': 'Formatting' },
    tool('bold', h('b', {}, 'B')),
    tool('italic', h('i', { class: 'font-serif' }, 'I')),
    tool('underline', h('u', {}, 'U')),
    tool('strike', h('s', {}, 'S')),
    divider(),
    tool('bullet', icon('bullets')),
    tool('number', icon('numbers')),
    tool('check', icon('checks')));

  const root = h('div', { class: 'rich-field' }, bar, area);

  area.addEventListener('input', () => { onchange(value()); showState(); });
  area.addEventListener('keyup', showState);
  area.addEventListener('mouseup', showState);
  area.addEventListener('focus', showState);
  area.addEventListener('blur', showState);
  area.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      const key = { b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()];
      COMMANDS[key].run();
      showState();
      onchange(value());
    }
    // Enter on a ticked item unticks it, the same as in the notes.
    if (e.key === 'Enter') {
      const node = getSelection().anchorNode;
      const li = (node?.nodeType === 1 ? node : node?.parentElement)?.closest('li');
      if (li?.dataset.done && !li.textContent.trim()) { delete li.dataset.done; onchange(value()); }
    }
  });
  area.addEventListener('paste', (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

  const value = () => area.innerHTML;
  return { root, area, value, focus: () => area.focus() };
}
