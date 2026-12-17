/** Modal berbasis <dialog> native (fokus terkunci, Esc menutup). Di layar kecil tampil sebagai bottom sheet. */
import { html, setHTML, nextId } from '../utils/dom.js';
import { icon } from './icons.js';
import { dialogIn, dialogOut, lockScroll, unlockScroll } from '../animation/index.js';

export function openModal({ title, body, footer, wide = false, onOpen, onSubmit, description }) {
  const dlg = document.createElement('dialog');
  dlg.className = 'modal';
  const tid = nextId('modal-title');
  dlg.setAttribute('aria-labelledby', tid);
  setHTML(dlg, html`<div class="modal__wrap" data-backdrop>
    <form class="modal__panel ${wide ? 'modal__panel--wide' : ''}" method="dialog" novalidate>
      <div class="modal__head"><div><h2 id="${tid}">${title}</h2>${description ? html`<p class="muted small">${description}</p>` : ''}</div>
        <button type="button" class="icon-btn icon-btn--sm" data-close aria-label="Tutup">${icon('x', 18)}</button></div>
      <div class="modal__body" data-lenis-prevent>${body}</div>
      ${footer ? html`<div class="modal__foot">${footer}</div>` : ''}
    </form></div>`);
  document.body.appendChild(dlg);
  const panel = dlg.querySelector('.modal__panel');
  let closing = false;
  const close = async (value) => {
    if (closing) return; closing = true;
    await dialogOut(panel);
    dlg.close(value);
  };
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close('cancel'); });
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) close('cancel');
    else if (e.target.matches('[data-backdrop]')) close('cancel');
  });
  dlg.addEventListener('close', () => { unlockScroll(); dlg.remove(); });
  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    if (onSubmit) { const keep = onSubmit(panel, e); if (keep === false) return; }
    close('ok');
  });
  lockScroll();
  dlg.showModal();
  dialogIn(panel);
  onOpen && onOpen(dlg, panel, close);
  return { dialog: dlg, close };
}
