/** Dokumen, Pengumuman, Agenda. */
import { html, raw, $, $$, debounce } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, chip, emptyState, alertBox } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { ROLES } from '../config/app.js';
import { TODAY } from '../api/demo-data.js';
import { fmtDate } from '../utils/format.js';
import { crumbsFor, relDay } from './shared.js';

/* ------------------------------------------------------------------ Dokumen */
const D = { q: '', cat: '' };
const CATS = ['SK', 'Surat Edaran', 'Undangan', 'Akademik', 'Template'];

async function loadDocs(ctx, root) {
  await ctx.load($('[data-region="docs"]', root), async () => {
    const rows = await get('document.list', { q: D.q, category: D.cat });
    if (!rows.length) return emptyState({ icon: 'fileText', title: 'Dokumen tidak ditemukan', text: 'Coba kata kunci atau kategori lain.' });
    return html`<ul class="docs">${rows.map((d) => html`<li class="docs__item"><span class="docs__ico docs__ico--${d.type.toLowerCase()}">${icon('fileText', 22)}<b>${d.type}</b></span>
      <div class="list__main"><span class="list__title">${d.title}</span><span class="small muted">${d.category} · ${fmtDate(d.date)} · ${d.size}</span></div>
      <button class="btn btn--sm" data-action="doc-dl" data-title="${d.title}">${icon('download', 16)} <span class="docs__dl">Unduh</span></button></li>`)}</ul>`;
  });
}

export const dokumen = {
  render(ctx) {
    return html`${pageHead({ crumbs: crumbsFor('Dokumen'), title: 'Dokumen', subtitle: 'Hanya dokumen yang diizinkan untuk role Anda yang tampil.',
      actions: can.uploadDocument(ctx.role) ? html`<button class="btn btn--primary" data-action="doc-up">${icon('upload', 18)} Unggah dokumen</button>` : '' })}
      <section class="card" data-anim><div class="toolbar"><div class="search">${icon('search', 18)}<label class="sr-only" for="d-q">Cari dokumen</label><input class="input" id="d-q" type="search" placeholder="Cari judul dokumen…" autocomplete="off" value="${D.q}"></div>
        <select class="select" id="d-cat" aria-label="Kategori"><option value="">Semua kategori</option>${CATS.map((c) => html`<option ${D.cat === c ? raw('selected') : ''}>${c}</option>`)}</select></div>
        <div class="card__body" data-region="docs"></div></section>`;
  },
  async mount(root, ctx) {
    $('#d-q', root).addEventListener('input', debounce((e) => { D.q = e.target.value; loadDocs(ctx, root); }, 250));
    $('#d-cat', root).addEventListener('change', (e) => { D.cat = e.target.value; loadDocs(ctx, root); });
    await loadDocs(ctx, root);
  },
};

/* ------------------------------------------------------------------ Pengumuman */
export const pengumuman = {
  render(ctx) {
    return html`${pageHead({ crumbs: crumbsFor('Pengumuman'), title: 'Pengumuman', subtitle: 'Pengumuman sesuai target penerima.',
      actions: can.publishContent(ctx.role) ? html`<button class="btn btn--primary" data-action="ann-new">${icon('plus', 18)} Buat pengumuman</button>` : '' })}<div data-region="ann"></div>`;
  },
  async mount(root, ctx) {
    await ctx.load($('[data-region="ann"]', root), async () => {
      const rows = await get('announcement.list');
      if (!rows.length) return emptyState({ icon: 'megaphone', title: 'Belum ada pengumuman', text: 'Pengumuman baru akan tampil di sini.' });
      return html`<div class="stack">${rows.map((n) => html`<article class="card card--pad" data-anim><div class="row row--between"><div class="chips">${n.pinned ? chip('Disematkan', 'accent') : ''}${n.targets.length >= 6 ? chip('Semua role') : n.targets.map((t) => chip(ROLES[t].label))}</div><span class="small muted">${fmtDate(n.date)}</span></div>
        <h2 style="margin-top:.6rem;font-size:var(--fs-lg)">${n.title}</h2><p class="muted" style="margin-top:.35rem">${n.body}</p><p class="small muted" style="margin-top:.6rem">Oleh ${n.author}</p></article>`)}</div>`;
    });
  },
};

/* ------------------------------------------------------------------ Agenda */
const A = { y: TODAY.getFullYear(), m: TODAY.getMonth(), sel: TODAY.getDate() };
let evs = [];
const catTone = { Ujian: 'bad', Keagamaan: 'ok', Rapat: 'info', Akademik: 'primary', Libur: 'accent' };

function calendar() {
  const { y, m } = A;
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; const days = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const onDay = (d) => evs.filter((e) => e.date.getFullYear() === y && e.date.getMonth() === m && e.date.getDate() === d);
  return html`<div class="cal-head"><button class="icon-btn icon-btn--sm" data-action="cal-prev" aria-label="Bulan sebelumnya">${icon('chevronLeft', 18)}</button><h2 aria-live="polite">${fmtDate(new Date(y, m, 1), { month: 'long', year: 'numeric' })}</h2><button class="icon-btn icon-btn--sm" data-action="cal-next" aria-label="Bulan berikutnya">${icon('chevronRight', 18)}</button></div>
    <div class="cal" role="grid">${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => html`<div class="cal__dow" role="columnheader">${d}</div>`)}
    ${cells.map((d) => { if (d == null) return html`<div class="cal__cell cal__cell--empty"></div>`; const n = onDay(d).length; const isT = d === TODAY.getDate() && m === TODAY.getMonth() && y === TODAY.getFullYear();
      return html`<button class="cal__cell cal__cell--btn ${isT ? 'is-today' : ''} ${A.sel === d ? 'is-sel' : ''}" data-action="cal-day" data-d="${d}" role="gridcell" aria-label="${d} ${fmtDate(new Date(y, m, d), { month: 'long' })}${n ? `, ${n} agenda` : ''}" aria-pressed="${A.sel === d}"><span class="cal__n">${d}</span>${n ? html`<span class="cal__dots" aria-hidden="true">${Array.from({ length: Math.min(n, 3) }, () => html`<i></i>`)}</span>` : ''}</button>`; })}</div>`;
}

function dayList() {
  const d = new Date(A.y, A.m, A.sel);
  const list = evs.filter((e) => e.date.toDateString() === d.toDateString());
  return html`<h3>${fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>${list.length ? html`<ul class="list" style="margin-top:.75rem">${list.map((e) => html`<li><span class="list__main"><span class="list__title">${e.title}</span><span class="small muted">${e.time} · ${e.place}</span></span>${chip(e.cat, catTone[e.cat])}</li>`)}</ul>` : html`<p class="muted small" style="margin-top:.5rem">Tidak ada agenda pada tanggal ini.</p>`}`;
}

function paint() { $('[data-cal]').innerHTML = String(calendar()); $('[data-day]').innerHTML = String(dayList()); }

export const agenda = {
  render() {
    return html`${pageHead({ crumbs: crumbsFor('Agenda'), title: 'Agenda', subtitle: 'Kegiatan dan kalender madrasah.' })}
      <div class="split"><section class="card card--pad" data-anim data-cal></section>
      <div class="stack"><section class="card card--pad" data-anim data-day></section><section class="card" data-anim><div class="card__head"><h2 class="card__title">Akan datang</h2></div><div class="card__body" data-region="up"></div></section></div></div>`;
  },
  async mount(root, ctx) {
    A.y = TODAY.getFullYear(); A.m = TODAY.getMonth(); A.sel = TODAY.getDate();
    await ctx.load($('[data-region="up"]', root), async () => {
      evs = await get('event.list');
      paint();
      return html`<ul class="list">${evs.slice(0, 5).map((e) => html`<li><span class="list__main"><span class="list__title">${e.title}</span><span class="small muted">${relDay(e.offset)} · ${e.time}</span></span>${chip(e.cat, catTone[e.cat])}</li>`)}</ul>`;
    });
  },
};

registerActions({
  'doc-dl': (el) => toast(`Demo: “${el.dataset.title}” tidak diunduh. File sungguhan disimpan privat di Google Drive dan dilayani lewat backend (Tahap 8).`, { tone: 'info', duration: 6000 }),
  'doc-up': () => openModal({
    title: 'Unggah dokumen (demo)', description: 'Simulasi pratinjau lokal; tidak ada berkas yang disimpan ke Google Drive.',
    body: html`<div class="form-grid"><div class="field"><label for="u-t">Judul</label><input class="input" id="u-t"></div><div class="field"><label for="u-c">Kategori</label><select class="select" id="u-c">${CATS.map((c) => html`<option>${c}</option>`)}</select></div>
      <div class="field"><label for="u-f">Berkas (PDF/DOCX)</label><input class="input" id="u-f" type="file" accept=".pdf,.doc,.docx"></div><p class="small muted" data-info></p></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Unggah</button>`,
    onOpen: (d) => d.querySelector('#u-f').addEventListener('change', (e) => { const f = e.target.files[0]; d.querySelector('[data-info]').textContent = f ? `Dipilih: ${f.name} (${Math.round(f.size / 1024)} KB) — hanya dibaca di perangkat ini.` : ''; }),
    onSubmit: () => toast('Demo: berkas tidak diunggah.', { tone: 'ok' }),
  }),
  'ann-new': () => openModal({
    title: 'Buat pengumuman (demo)', description: 'Tidak diterbitkan ke pengguna lain pada Tahap 1.',
    body: html`<div class="form-grid"><div class="field"><label for="a-t">Judul</label><input class="input" id="a-t"></div><div class="field"><label for="a-b">Isi</label><textarea class="textarea" id="a-b"></textarea></div>
      <fieldset class="field" style="border:0;padding:0;margin:0"><legend class="label">Target penerima</legend><div class="chips">${['guru', 'wali', 'murid'].map((r) => html`<label class="check"><input type="checkbox" checked> ${ROLES[r].label}</label>`)}</div></fieldset></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Terbitkan</button>`,
    onSubmit: () => toast('Demo: pengumuman tidak diterbitkan.', { tone: 'ok' }),
  }),
  'cal-day': (el) => { A.sel = Number(el.dataset.d); paint(); },
  'cal-prev': () => { A.m--; if (A.m < 0) { A.m = 11; A.y--; } A.sel = 1; paint(); },
  'cal-next': () => { A.m++; if (A.m > 11) { A.m = 0; A.y++; } A.sel = 1; paint(); },
});
void $$; void alertBox;
