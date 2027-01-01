import { html, $, setHTML } from '../utils/dom.js';
import { icon } from './icons.js';
import { toastIn, toastOut } from '../animation/index.js';

const ICON = { info: 'info', ok: 'check', warn: 'alert', bad: 'alert' };

/** Toast non-blocking. tone: info | ok | warn | bad. */
export function toast(message, { tone = 'info', duration = 4200 } = {}) {
  const region = $('#toast-region');
  if (!region) return;
  const el = document.createElement('div');
  el.className = `toast toast--${tone}`;
  setHTML(el, html`<span class="toast__icon">${icon(ICON[tone] || 'info', 18)}</span><div class="toast__msg">${message}</div><button class="icon-btn icon-btn--sm" aria-label="Tutup notifikasi" type="button">${icon('x', 16)}</button>`);
  region.appendChild(el);
  while (region.children.length > 3) region.firstElementChild.remove();
  toastIn(el);
  let closed = false;
  const close = async () => { if (closed) return; closed = true; await toastOut(el); el.remove(); };
  el.querySelector('button').addEventListener('click', close);
  if (duration) setTimeout(close, duration);
}
