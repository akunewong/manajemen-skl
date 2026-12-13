import { html, raw, $, $$, setHTML, debounce } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, table, pager, avatar, statusChip, chip, alertBox, field, emptyState } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { CLASSES } from '../api/demo-data.js';
import { crumbsFor } from './shared.js';
import { pageIn } from '../animation/index.js';

const S = { tab: 'siswa', q: '', classId: '', page: 1 };

function studentForm() {
  return html`<div class="form-grid form-grid--2">
    <div class="field span-2"><label for="f-name">Nama lengkap</label><input class="input" id="f-name" name="name" autocomplete="off" required><span class="field__error" data-err="name" hidden>Nama wajib diisi.</span></div>
    <div class="field"><label for="f-nis">NIS</label><input class="input" id="f-nis" name="nis" inputmode="numeric" required><span class="field__error" data-err="nis" hidden>NIS wajib diisi (angka).</span></div>
    <div class="field"><label for="f-class">Kelas</label><select class="select" id="f-class" name="class">${CLASSES.map((c) => html`<option>${c.name}</option>`)}</select></div>
    <div class="field"><label for="f-gender">Jenis kelamin</label><select class="select" id="f-gender"><option>Laki-laki</option><option>Perempuan</option></select></div>
    <div class="field"><label for="f-status">Status</label><select class="select" id="f-status"><option>Aktif</option><option>Alumni</option><option>Pindah</option></select></div>
    <div class="span-2">${alertBox('', 'info', html`Data identitas sensitif (NIK, alamat) <b>tidak diminta</b> pada demo; hanya dikumpulkan bila terbukti wajib untuk EMIS/RDM (keputusan D-16).`)}</div>
  </div>`;
}

function addStudent() {
  openModal({
    title: 'Tambah siswa (demo)', description: 'Data tidak disimpan ke mana pun pada Tahap 1.',
    body: studentForm(),
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Simpan</button>`,
    onSubmit: (panel) => {
      let ok = true;
      const name = panel.querySelector('#f-name'), nis = panel.querySelector('#f-nis');
      [[name, 'name', !name.value.trim()], [nis, 'nis', !/^\d{4,}$/.test(nis.value.trim())]].forEach(([el, k, bad]) => {
        panel.querySelector(`[data-err="${k}"]`).hidden = !bad;
        el.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad && ok) el.focus();
        if (bad) ok = false;
      });
      if (!ok) return false;
      toast(`Demo: “${name.value.trim()}” tidak disimpan (belum ada backend).`, { tone: 'ok' });
    },
  });
}

async function showStudent(id) {
  const s = await get('student.get', { id });
  openModal({
    title: s.name, description: `NIS ${s.nis} · ${s.className}`,
    body: html`<dl class="dl">
      <dt>Status</dt><dd>${statusChip(s.status)}</dd>
      <dt>Kelas</dt><dd>${s.className}</dd>
      <dt>Wali kelas</dt><dd>${s.homeroom.name}</dd>
      <dt>Jenis kelamin</dt><dd>${s.gender === 'L' ? 'Laki-laki' : 'Perempuan'}</dd>
      <dt>Wali murid</dt><dd>${s.guardian ? s.guardian.name : 'Belum terhubung'}</dd>
      <dt>NIK / alamat</dt><dd class="muted">Tidak dikumpulkan pada demo</dd></dl>`,
    footer: html`<a class="btn" href="#/profil/${s.id}" data-close>Lihat profil</a><button type="button" class="btn btn--primary" data-close>Tutup</button>`,
  });
}

async function loadList(ctx, root) {
  const region = $('[data-region="list"]', root);
  const base = { q: S.q, page: S.page };
  await ctx.load(region, async () => {
    if (S.tab === 'siswa') {
      const r = await get('student.list', { ...base, classId: S.classId });
      return html`${table({
        caption: 'Daftar siswa', rows: r.items, cols: [
          { label: 'Siswa', render: (x) => html`<div class="cell-person">${avatar(x, 'sm')}<div><div class="cell-person__name">${x.name}</div><div class="cell-person__sub">NIS ${x.nis}</div></div></div>` },
          { label: 'Kelas', key: 'className' },
          { label: 'Status', render: (x) => statusChip(x.status) },
          { label: '', cls: 'col-act', render: (x) => html`<button class="btn btn--sm" data-action="md-detail" data-id="${x.id}">Detail</button>` },
        ],
      })}${r.total ? pager(r, 'md-page') : ''}`;
    }
    if (S.tab === 'guru') {
      const r = await get('teacher.list', base);
      return html`${table({
        caption: 'Daftar guru', rows: r.items, cols: [
          { label: 'Guru', render: (x) => html`<div class="cell-person">${avatar(x, 'sm')}<div class="cell-person__name">${x.name}</div></div>` },
          { label: 'Mapel', key: 'subject' },
          { label: 'Kelas diampu', render: (x) => x.classNames.join(', ') },
          { label: 'Wali kelas', key: 'homeroomName' },
          { label: '', cls: 'col-act', render: (x) => html`<a class="btn btn--sm" href="#/profil/${x.id}">Profil</a>` },
        ],
      })}${pager(r, 'md-page')}`;
    }
    if (S.tab === 'kelas') {
      const rows = await get('class.list');
      return table({ caption: 'Daftar kelas', rows, cols: [
        { label: 'Kelas', render: (x) => html`<b>${x.name}</b>` }, { label: 'Tingkat', key: 'level' }, { label: 'Peminatan', key: 'track' },
        { label: 'Wali kelas', key: 'homeroomName' }, { label: 'Jumlah siswa', key: 'count', cls: 'col-num' },
      ] });
    }
    const rows = await get('subject.list');
    return table({ caption: 'Daftar mata pelajaran', rows, cols: [{ label: 'Mata pelajaran', render: (x) => html`<b>${x.name}</b>` }, { label: 'Guru pengampu', key: 'teacherName' }] });
  });
}

export default {
  render(ctx) {
    const r = ctx.role;
    if (r === 'wali' || r === 'murid') {
      return html`${pageHead({ crumbs: crumbsFor(r === 'wali' ? 'Data Anak' : 'Data Saya'), title: r === 'wali' ? 'Data Anak' : 'Data Saya', subtitle: 'Hanya data yang terhubung dengan akun Anda (cakupan LINKED/OWN).' })}<div data-region="own"></div>`;
    }
    const manage = can.manageMasterData(r);
    const tabs = r === 'guru' ? [['siswa', 'Siswa'], ['kelas', 'Kelas']] : [['siswa', 'Siswa'], ['guru', 'Guru'], ['kelas', 'Kelas'], ['mapel', 'Mata pelajaran']];
    return html`${pageHead({
      crumbs: crumbsFor('Master Data'), title: 'Master Data',
      subtitle: r === 'guru' ? 'Siswa pada kelas yang Anda ampu (cakupan ASSIGNED).' : 'Siswa, guru, kelas, dan mata pelajaran.',
      actions: manage ? html`<button class="btn btn--primary" data-action="md-add">${icon('plus', 18)} Tambah siswa</button>` : '',
    })}
    <div class="tabs" role="tablist" aria-label="Jenis data" data-anim>${tabs.map(([id, l]) => html`<button class="tab" role="tab" data-action="md-tab" data-tab="${id}" aria-selected="${S.tab === id}">${l}</button>`)}</div>
    <section class="card" data-anim>
      <div class="toolbar" data-toolbar>
        <div class="search"><span class="sr-only"><label for="md-q">Cari</label></span>${icon('search', 18)}<input class="input" id="md-q" type="search" placeholder="Cari nama atau NIS…" value="${S.q}" autocomplete="off"></div>
        <select class="select" id="md-class" aria-label="Filter kelas"><option value="">Semua kelas</option>${CLASSES.map((c) => html`<option value="${c.id}" ${S.classId === c.id ? raw('selected') : ''}>${c.name}</option>`)}</select>
      </div>
      <div class="card__body--flush" data-region="list"></div>
    </section>`;
  },

  async mount(root, ctx) {
    if (ctx.role === 'wali' || ctx.role === 'murid') {
      await ctx.load($('[data-region="own"]', root), async () => {
        const list = await get('student.list', {});
        return html`<div class="stack">${list.items.map((s) => html`<section class="card card--pad child" data-anim>${avatar(s, 'lg')}<div class="grow"><h2>${s.name}</h2><div class="row">${chip(s.className, 'primary')}${statusChip(s.status)}<span class="small muted">NIS ${s.nis}</span></div></div><button class="btn" data-action="md-detail" data-id="${s.id}">Lihat detail</button></section>`)}
          ${alertBox('', 'lock', 'Nomor identitas sensitif tidak ditampilkan (aturan privasi D-16).')}</div>`;
      });
      return;
    }
    const sync = () => { S.page = 1; loadList(ctx, root); };
    $('#md-q', root).addEventListener('input', debounce((e) => { S.q = e.target.value; sync(); }, 250));
    $('#md-class', root).addEventListener('change', (e) => { S.classId = e.target.value; sync(); });
    const toolbar = $('[data-toolbar]', root);
    const upd = () => { toolbar.hidden = S.tab === 'kelas' || S.tab === 'mapel'; $('#md-class', root).hidden = S.tab !== 'siswa'; };
    root._mdUpdate = () => { upd(); loadList(ctx, root); };
    upd();
    await loadList(ctx, root);
    root._ctx = ctx;
  },
};

registerActions({
  'md-add': () => addStudent(),
  'md-detail': (el) => showStudent(el.dataset.id),
  'md-tab': (el) => {
    S.tab = el.dataset.tab; S.page = 1; S.q = '';
    $$('[data-action="md-tab"]').forEach((b) => b.setAttribute('aria-selected', String(b === el)));
    const q = $('#md-q'); if (q) q.value = '';
    $('#main')._mdUpdate?.();
  },
  'md-page': (el) => { S.page = Number(el.dataset.page); $('#main')._mdUpdate?.(); },
});
void setHTML; void emptyState; void pageIn;
