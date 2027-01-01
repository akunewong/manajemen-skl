import { html, raw, $, debounce } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, avatar, chip, pager, emptyState, alertBox } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { registerActions } from '../components/actions.js';
import { ROLES } from '../config/app.js';
import { crumbsFor } from './shared.js';

const S = { q: '', role: '', page: 1 };

async function load(ctx, root) {
  await ctx.load($('[data-region="dir"]', root), async () => {
    const r = await get('directory.list', { q: S.q, role: S.role, page: S.page, pageSize: 12 });
    if (!r.total) return emptyState({ icon: 'users', title: 'Pengguna tidak ditemukan', text: 'Coba kata kunci lain atau ubah filter role.', action: html`<button class="btn" data-action="dir-reset">Atur ulang filter</button>` });
    return html`<div class="grid grid--auto-sm">${r.items.map((p) => html`<a class="card card--pad person" href="#/profil/${p.id}" data-anim>${avatar(p, 'lg')}<div class="person__name">${p.name}</div><div class="small muted">${p.unit}</div>${chip(ROLES[p.role].label, p.role === 'murid' ? '' : 'primary')}</a>`)}</div>${pager(r, 'dir-page')}`;
  });
}

export default {
  render() {
    return html`${pageHead({ crumbs: crumbsFor('Direktori'), title: 'Direktori', subtitle: 'Cari pengguna madrasah. Hanya informasi publik yang ditampilkan.' })}
      <div class="stack"><section class="card" data-anim><div class="toolbar"><div class="search">${icon('search', 18)}<label class="sr-only" for="dir-q">Cari pengguna</label><input class="input" id="dir-q" type="search" placeholder="Cari nama atau kelas/unit…" value="${S.q}" autocomplete="off"></div>
        <select class="select" id="dir-role" aria-label="Filter role"><option value="">Semua role</option>${Object.values(ROLES).map((r) => html`<option value="${r.id}" ${S.role === r.id ? raw('selected') : ''}>${r.label}</option>`)}</select></div></section>
      <div data-region="dir"></div>
      ${alertBox('', 'lock', 'Direktori tidak menampilkan password, nomor identitas, alamat rumah, atau data keuangan (BLUEPRINT 11).')}</div>`;
  },
  async mount(root, ctx) {
    root._dirCtx = ctx;
    $('#dir-q', root).addEventListener('input', debounce((e) => { S.q = e.target.value; S.page = 1; load(ctx, root); }, 250));
    $('#dir-role', root).addEventListener('change', (e) => { S.role = e.target.value; S.page = 1; load(ctx, root); });
    await load(ctx, root);
  },
};

registerActions({
  'dir-page': (el) => { S.page = Number(el.dataset.page); const m = $('#main'); load(m._dirCtx, m); },
  'dir-reset': () => { S.q = ''; S.role = ''; S.page = 1; $('#dir-q').value = ''; $('#dir-role').value = ''; const m = $('#main'); load(m._dirCtx, m); },
});
