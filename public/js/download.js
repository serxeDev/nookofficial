import { h } from './ui.js';

/** Hands a file to the browser to save. */
export function download(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** A title as a file name, without the signs a computer does not allow. */
export const fileNameOf = (title, spare) => title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || spare;

let jspdf;
/** The PDF tool, fetched the first time it is needed. */
export const loadPdf = () => (jspdf ??= new Promise((ok, no) => {
  document.head.append(h('script', { src: '/vendor/jspdf/jspdf.umd.min.js', onload: () => ok(window.jspdf.jsPDF), onerror: () => { jspdf = null; no(new Error('The PDF tool did not load.')); } }));
}));
