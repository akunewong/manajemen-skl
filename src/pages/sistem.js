import { html } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, table, statusChip, chip, alertBox } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { PAGES, ROLES, ROLE_ORDER, labelFor } from '../config/app.js';
import { canAccess } from '../permission/access.js';
import { crumbsFor } from './shared.js';

export default {
  render() {
    return html`${pageHead({ crumbs: crumbsFor('Administrasi Sistem'), title: 'Administrasi Sistem', subtitle: 'Menu teknis khusus Admin: akun, role, integrasi, backup.' })}
    <div class="stack">${alertBox('warn', 'alert', 'Halaman ini hanya kerangka tampilan. Pengelolaan akun, role/permission, integrasi, dan backup belum diimplementasikan (Tahap 2–3).')}
      <section class="card" data-anim><div class="card__head"><h2 class="card__title">Akun pengguna</h2></div><div class="card__body card__body--flush" data-region="acc"></div></section>
      <section class="card" data-anim><div class="card__head"><h2 class="card__title">Visibilitas menu per role (demo)</h2></div><div class="card__body card__body--flush">
        <div class="table-scroll"><table class="table"><caption class="sr-only">Visibilitas menu per role</caption><thead><tr><th scope="col">Menu</th>${ROLE_ORDER.map((r) => html`<th scope="col" class="col-num">${ROLES[r].label}</th>`)}</tr></thead>
        <tbody>${PAGES.map((p) => html`<tr><th scope="row" style="text-transform:none;letter-spacing:0;font-size:var(--fs-sm);color:var(--text);background:none">${labelFor(p.id, 'admin')}</th>${ROLE_ORDER.map((r) => html`<td class="col-num">${canAccess(r, p.id) ? html`<span class="ok-mark">${icon('check', 16)}<span class="sr-only">Ya</span></span>` : html`<span class="muted"><span aria-hidden="true">—</span><span class="sr-only">Tidak</span></span>`}</td>`)}</tr>`)}</tbody></table></div></div></section>
      <section class="card card--pad stack" data-anim><h2 class="card__title">Konfigurasi teknis</h2><ul class="list">${['Integrasi Google Apps Script', 'Spreadsheet & folder Drive', 'Backup dan pemulihan', 'Audit log'].map((x) => html`<li><span class="list__main">${x}</span>${chip('Belum dikonfigurasi', 'warn')}</li>`)}</ul></section></div>`;
  },
  async mount(root, ctx) {
    await ctx.load(root.querySelector('[data-region="acc"]'), async () => {
      const rows = await get('system.accounts');
      return table({ caption: 'Akun', rows, cols: [{ label: 'Nama', key: 'name' }, { label: 'Username', key: 'username' }, { label: 'Role', render: (r) => chip(ROLES[r.role].label) }, { label: 'Status', render: (r) => statusChip(r.status) }, { label: 'Aktif terakhir', key: 'last' }] });
    });
  },
};
