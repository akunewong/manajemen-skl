/** Komponen UI kecil berbasis string HTML (auto-escape lewat html``). */
import { html, raw, esc } from '../utils/dom.js';
import { icon } from './icons.js';
import { initials, avatarColor } from '../utils/format.js';
import { profileOverrides } from '../api/demoApi.js';

export function avatar(person, size = '') {
  const ov = profileOverrides[person.id];
  const cls = `avatar${size ? ' avatar--' + size : ''}`;
  if (ov?.photo) return html`<span class="${cls}" role="img" aria-label="Foto ${person.name}"><img src="${ov.photo}" alt=""></span>`;
  return html`<span class="${cls}" style="background:${avatarColor(person.id)}" aria-hidden="true">${initials(person.name)}</span>`;
}

const STATUS = {
  LUNAS: ['ok', 'Lunas'], SEBAGIAN: ['warn', 'Sebagian'], BELUM: ['info', 'Belum bayar'], TERLAMBAT: ['bad', 'Terlambat'],
  MENUNGGU: ['warn', 'Menunggu'], DISETUJUI: ['ok', 'Disetujui'], DITOLAK: ['bad', 'Ditolak'],
  ACTIVE: ['ok', 'Aktif'], INACTIVE: ['', 'Nonaktif'], ALUMNI: ['info', 'Alumni'], TRANSFERRED_OUT: ['warn', 'Pindah'],
  AKTIF: ['ok', 'Aktif'], NONAKTIF: ['', 'Nonaktif'],
  DIKUMPULKAN: ['info', 'Dikumpulkan'], DINILAI: ['ok', 'Dinilai'], BELUM_TUGAS: ['warn', 'Belum dikumpulkan'],
};
export function statusChip(s, labelOverride) {
  const [tone, label] = STATUS[s] || ['', s];
  return html`<span class="chip ${tone ? 'chip--' + tone : ''}">${labelOverride || label}</span>`;
}
export const chip = (text, tone = '') => html`<span class="chip ${tone ? 'chip--' + tone : ''}">${text}</span>`;

/** Tabel responsif: ≥640px tabel biasa; <640px menjadi kartu bertumpuk (label dari data-label). */
export function table({ cols, rows, caption, stack = true, empty }) {
  if (!rows.length) return empty || emptyState({ icon: 'inbox', title: 'Tidak ada data', text: 'Belum ada data yang cocok dengan filter saat ini.' });
  const stackCls = stack ? ' table--stack' : '';
  return html`<div class="table-scroll"><table class="table${stackCls}" role="table">
    ${caption ? html`<caption class="sr-only">${caption}</caption>` : ''}
    <thead role="rowgroup"><tr role="row">${cols.map((c) => html`<th role="columnheader" scope="col" class="${c.cls || ''}">${c.label}</th>`)}</tr></thead>
    <tbody role="rowgroup">${rows.map((r, i) => html`<tr role="row">${cols.map((c) => html`<td role="cell" data-label="${c.label}" class="${c.cls || ''}">${c.render ? c.render(r, i) : r[c.key]}</td>`)}</tr>`)}</tbody>
  </table></div>`;
}

export function pager({ page, pageSize, total }, action = 'page') {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total ? (page - 1) * pageSize + 1 : 0;
  const to = Math.min(total, page * pageSize);
  return html`<div class="pager"><span>Menampilkan ${from}–${to} dari ${total}</span>
    <div class="pager__btns">
      <button class="btn btn--sm" data-action="${action}" data-page="${page - 1}" ${page <= 1 ? raw('disabled') : ''}>${icon('chevronLeft', 16)} Sebelumnya</button>
      <button class="btn btn--sm" data-action="${action}" data-page="${page + 1}" ${page >= pages ? raw('disabled') : ''}>Berikutnya ${icon('chevronRight', 16)}</button>
    </div></div>`;
}

export function emptyState({ icon: ic = 'inbox', title, text, action }) {
  return html`<div class="empty"><span class="empty__icon">${icon(ic, 28)}</span><h3>${title}</h3><p class="empty__text">${text || ''}</p>${action || ''}</div>`;
}

export function alertBox(tone, ic, content) {
  return html`<div class="alert ${tone ? 'alert--' + tone : ''}" role="note">${icon(ic, 18)}<div>${content}</div></div>`;
}

export function skeletonPage() {
  return html`<div class="stack" aria-busy="true" aria-live="polite"><span class="sr-only">Memuat…</span>
    <span class="skeleton skeleton--title"></span>
    <div class="grid grid--auto"><span class="skeleton skeleton--block"></span><span class="skeleton skeleton--block"></span><span class="skeleton skeleton--block"></span></div>
    <span class="skeleton skeleton--line" style="width:90%"></span><span class="skeleton skeleton--line" style="width:75%"></span><span class="skeleton skeleton--line" style="width:82%"></span></div>`;
}

export function pageHead({ crumbs = [], title, subtitle, actions }) {
  const last = crumbs.length - 1;
  return html`<header class="page-head" data-anim>
    <div class="page-head__text">
      <nav class="crumbs" aria-label="Breadcrumb">${crumbs.map((c, i) => html`${i ? icon('chevronRight', 14) : ''}${i === last || !c.href ? html`<span ${i === last ? raw('aria-current="page"') : ''}>${c.label}</span>` : html`<a href="${c.href}">${c.label}</a>`}`)}</nav>
      <h1>${title}</h1>${subtitle ? html`<p class="muted">${subtitle}</p>` : ''}
    </div>
    ${actions ? html`<div class="page-head__actions">${actions}</div>` : ''}
  </header>`;
}

export const field = ({ id, label, hint, children }) => html`<div class="field"><label for="${id}">${label}</label>${children}${hint ? html`<span class="field__hint">${hint}</span>` : ''}</div>`;
export { esc };
