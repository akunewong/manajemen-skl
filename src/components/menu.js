/** Dropdown menu: popover `position: fixed` yang ditempatkan dari pemicu, tidak terpotong overflow tabel/kartu. */
import { html, esc, raw } from '../utils/dom.js';
import { icon } from './icons.js';
import { menuIn } from '../animation/index.js';

let openState = null;

export function closeMenu() {
  if (!openState) return;
  const { el, trigger, off } = openState;
  off();
  el.remove();
  trigger.setAttribute('aria-expanded', 'false');
  openState = null;
}

/** items: [{label, sub, icon, checked, href, onSelect, danger, sep, title}] */
export function openMenu(trigger, { items, title, align = 'end', label = 'Menu' }) {
  if (openState && openState.trigger === trigger) { closeMenu(); return; }
  closeMenu();
  const el = document.createElement('div');
  el.className = 'menu';
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', label);
  el.setAttribute('data-lenis-prevent', '');
  const radio = items.some((i) => i.checked != null);
  el.innerHTML = String(html`${title ? html`<div class="menu__title">${title}</div>` : ''}${items.map((it, i) => {
    if (it.sep) return html`<div class="menu__sep" role="separator"></div>`;
    const inner = html`${it.icon ? icon(it.icon, 18) : ''}<span class="grow">${it.label}${it.sub ? html`<small>${it.sub}</small>` : ''}</span>${it.checked ? icon('check', 16) : ''}`;
    const role = radio ? 'menuitemradio' : 'menuitem';
    const aria = radio ? `aria-checked="${it.checked ? 'true' : 'false'}"` : '';
    return it.href
      ? html`<a class="menu__item" role="${role}" ${raw(aria)} href="${it.href}" data-i="${i}">${inner}</a>`
      : html`<button type="button" class="menu__item" role="${role}" ${raw(aria)} data-i="${i}" ${it.danger ? raw('style="color:var(--bad)"') : ''}>${inner}</button>`;
  })}`);
  document.body.appendChild(el);

  // Penempatan: di bawah pemicu, dibalik ke atas bila tidak muat; dijepit di dalam viewport.
  const r = trigger.getBoundingClientRect();
  const w = el.offsetWidth, h = el.offsetHeight, vw = document.documentElement.clientWidth, vh = window.innerHeight;
  let left = align === 'end' ? r.right - w : r.left;
  left = Math.max(8, Math.min(left, vw - w - 8));
  let top = r.bottom + 6;
  if (top + h > vh - 8 && r.top - h - 6 > 8) top = r.top - h - 6;
  top = Math.max(8, Math.min(top, vh - h - 8));
  el.style.left = `${left}px`; el.style.top = `${top}px`;

  trigger.setAttribute('aria-expanded', 'true');
  menuIn(el);

  const focusables = () => Array.from(el.querySelectorAll('.menu__item'));
  focusables()[Math.max(0, items.findIndex((i) => i.checked))]?.focus();

  const onDoc = (e) => { if (!el.contains(e.target) && !trigger.contains(e.target)) closeMenu(); };
  const onKey = (e) => {
    const f = focusables(); const i = f.indexOf(document.activeElement);
    if (e.key === 'Escape') { closeMenu(); trigger.focus(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); f[(i + 1) % f.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); f[(i - 1 + f.length) % f.length]?.focus(); }
    else if (e.key === 'Tab') closeMenu();
  };
  const onResize = () => closeMenu();
  document.addEventListener('pointerdown', onDoc, true);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onResize, { passive: true });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.menu__item'); if (!b) return;
    const it = items[Number(b.dataset.i)];
    closeMenu();
    it?.onSelect && it.onSelect(it);
  });
  openState = { el, trigger, off: () => { document.removeEventListener('pointerdown', onDoc, true); document.removeEventListener('keydown', onKey); window.removeEventListener('resize', onResize); window.removeEventListener('scroll', onResize); } };
}
