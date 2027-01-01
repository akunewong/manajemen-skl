/** Utilitas DOM: template HTML dengan auto-escape (anti-XSS) dan helper kecil. */

class Raw {
  constructor(s) { this.s = s; }
  toString() { return this.s; }
}

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => MAP[c]);

/** Tandai string sebagai HTML tepercaya (hasil html``/icon()). */
export const raw = (s) => new Raw(String(s ?? ''));

const render = (v) => {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(render).join('');
  if (v === false || v == null) return '';
  return esc(v);
};

/** Tagged template: nilai otomatis di-escape kecuali berupa hasil html``/raw(). */
export function html(strings, ...vals) {
  let out = strings[0];
  for (let i = 0; i < vals.length; i++) out += render(vals[i]) + strings[i + 1];
  return new Raw(out);
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function setHTML(el, content) {
  el.innerHTML = content instanceof Raw ? content.s : String(content);
}

/** Id unik untuk label/aria. */
let uid = 0;
export const nextId = (p = 'id') => `${p}-${++uid}`;

export const debounce = (fn, ms = 200) => {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
};

export const prefersReducedMotion = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
