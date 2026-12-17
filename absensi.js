import { html, raw, $, $$ } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, table, statusChip, chip, alertBox, avatar } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { CLASSES, MY_CLASS, TODAY } from '../api/demo-data.js';
import { fmtDate } from '../utils/format.js';
import { crumbsFor } from './shared.js';

const ST = [['H', 'Hadir'], ['I', 'Izin'], ['S', 'Sakit'], ['A', 'Alpa']];
const S = { classId: MY_CLASS, tab: 'harian' };
let sheet = {};

const counts = () => ST.map(([k, l]) => [l, Object.values(sheet).filter((v) => v === k).length]);
function summary() {
  const el = $('[data-att-sum]'); if (!el) return;
  el.innerHTML = String(html`${counts().map(([l, n]) => html`<span class="chip ${l === 'Hadir' ? 'chip--ok' : l === 'Alpa' ? 'chip--bad' : 'chip--warn'}">${l}: <b class="num">${n}</b></span>`)}`);
}

function sheetView(rows) {
  sheet = Object.fromEntries(rows.map((r) => [r.id, r.status]));
  return html`<div class="att" role="list">${rows.map((r) => html`<div class="att__row" role="listitem" data-sid="${r.id}">
    <div class="cell-person">${avatar({ id: r.id, name: r.name }, 'sm')}<div><div class="cell-person__name">${r.name}</div><div class="cell-person__sub">NIS ${r.nis}</div></div></div>
    <div class="segmented segmented--fill att__seg" role="group" aria-label="Status ${r.name}">${ST.map(([k, l]) => html`<button type="button" class="segmented__btn" data-action="att-set" data-sid="${r.id}" data-st="${k}" aria-pressed="${r.status === k}" aria-label="${l}"><span aria-hidden="true">${k}</span><span class="att__lbl">${l.slice(1)}</span></button>`)}</div>
  </div>`)}</div>`;
}

async function loadDaily(ctx, root) {
  await ctx.load($('[data-region="daily"]', root), async () => {
    const d = await get('attendance.sheet', { classId: S.classId });
    return html`<div class="att-bar"><div class="chips" data-att-sum></div>
      <div class="row"><button class="btn btn--sm" data-action="att-all">Tandai semua hadir</button><button class="btn btn--primary btn--sm" data-action="att-save">${icon('check', 16)} Simpan absensi</button></div></div>${sheetView(d.rows)}`;
  });
  summary();
}

async function loadLeaves(ctx, root, mount = '[data-region="leave"]') {
  await ctx.load($(mount, root), async () => {
    const rows = await get('leave.list');
    const approve = can.approveLeave(ctx.role);
    return html`${table({
      caption: 'Pengajuan izin dan sakit', rows, empty: html`<p class="muted small card__body">Belum ada pengajuan.</p>`, cols: [
        { label: 'Siswa', render: (x) => html`<div class="cell-person__name">${x.studentName}</div><div class="cell-person__sub">${x.className}</div>` },
        { label: 'Jenis', render: (x) => chip(x.type === 'S' ? 'Sakit' : 'Izin', x.type === 'S' ? 'warn' : 'info') },
        { label: 'Tanggal', render: (x) => fmtDate(x.from, { day: 'numeric', month: 'short' }) + (x.to - x.from ? ' – ' + fmtDate(x.to, { day: 'numeric', month: 'short' }) : '') },
        { label: 'Alasan', render: (x) => html`<span class="small">${x.reason}</span>` },
        { label: 'Status', render: (x) => statusChip(x.status) },
        ...(approve ? [{ label: '', cls: 'col-act', render: (x) => x.status === 'MENUNGGU' ? html`<button class="btn btn--sm" data-action="leave-no" data-name="${x.studentName}">Tolak</button> <button class="btn btn--primary btn--sm" data-action="leave-ok" data-name="${x.studentName}">Setujui</button>` : '' }] : []),
      ],
    })}`;
  });
}

function requestForm(role) {
  openModal({
    title: 'Ajukan izin / sakit (demo)', description: 'Pengajuan tidak dikirim ke mana pun pada Tahap 1.',
    body: html`<div class="form-grid form-grid--2">
      <div class="field"><label for="l-type">Jenis</label><select class="select" id="l-type"><option>Izin</option><option>Sakit</option></select></div>
      <div class="field"><label for="l-date">Tanggal</label><input class="input" id="l-date" type="date"></div>
      <div class="field span-2"><label for="l-reason">Alasan</label><textarea class="textarea" id="l-reason" required placeholder="Tuliskan alasan singkat"></textarea><span class="field__error" data-err hidden>Alasan wajib diisi.</span></div>
      <div class="field span-2"><label for="l-file">Lampiran (opsional)</label><input class="input" id="l-file" type="file" accept="image/*,.pdf"><span class="field__hint">Simulasi: berkas hanya dibaca di perangkat ini, tidak diunggah ke Google Drive.</span></div></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Kirim pengajuan</button>`,
    onSubmit: (p) => {
      const r = p.querySelector('#l-reason'); const bad = !r.value.trim();
      p.querySelector('[data-err]').hidden = !bad; r.setAttribute('aria-invalid', String(bad));
      if (bad) { r.focus(); return false; }
      toast('Demo: pengajuan tercatat di tampilan ini saja. Persetujuan oleh Operator/Kepala Sekolah dibangun di tahap berikutnya.', { tone: 'ok' });
    },
  });
  void role;
}

function monthView(data) {
  const y = data.year, m = data.month;
  const first = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate();
  const lead = (first + 6) % 7; // Senin pertama
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const tally = Object.values(data.days).reduce((a, s) => ({ ...a, [s]: (a[s] || 0) + 1 }), {});
  const total = Object.keys(data.days).length;
  return html`<div class="cal-head"><h3>${fmtDate(new Date(y, m, 1), { month: 'long', year: 'numeric' })}</h3>
    <div class="chips"><span class="chip chip--ok">Hadir ${tally.H || 0}</span><span class="chip chip--warn">Sakit ${tally.S || 0}</span><span class="chip chip--info">Izin ${tally.I || 0}</span><span class="chip">Alpa ${tally.A || 0}</span></div></div>
    <div class="cal" role="grid" aria-label="Rekap kehadiran bulan ini">
      ${['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => html`<div class="cal__dow" role="columnheader">${d}</div>`)}
      ${cells.map((d) => d == null ? html`<div class="cal__cell cal__cell--empty"></div>` : html`<div class="cal__cell ${d === TODAY.getDate() ? 'is-today' : ''}" role="gridcell"><span class="cal__n">${d}</span>${data.days[d] ? html`<span class="cal__mark cal__mark--${data.days[d]}" title="${{ H: 'Hadir', S: 'Sakit', I: 'Izin', A: 'Alpa' }[data.days[d]]}">${data.days[d]}</span>` : ''}</div>`)}
    </div><p class="small muted" style="margin-top:.75rem">Persentase hadir: <b>${total ? Math.round(((tally.H || 0) / total) * 1000) / 10 : 0}%</b> dari ${total} hari sekolah.</p>`;
}

export default {
  render(ctx) {
    const r = ctx.role; const own = r === 'wali' || r === 'murid';
    const title = own ? (r === 'wali' ? 'Absensi Anak' : 'Absensi Saya') : 'Absensi';
    if (own) {
      return html`${pageHead({ crumbs: crumbsFor(title), title, subtitle: 'Rekap kehadiran bulan berjalan dan pengajuan izin/sakit.', actions: html`<button class="btn btn--primary" data-action="leave-new">${icon('plus', 18)} Ajukan izin/sakit</button>` })}
        <div class="split"><section class="card card--pad" data-anim><div data-region="month"></div></section>
        <section class="card" data-anim><div class="card__head"><h2 class="card__title">Pengajuan saya</h2></div><div class="card__body card__body--flush" data-region="leave"></div></section></div>`;
    }
    const rec = can.recordAttendance(r);
    return html`${pageHead({ crumbs: crumbsFor('Absensi'), title: 'Absensi', subtitle: `${fmtDate(TODAY, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}` })}
      <div class="tabs" role="tablist" data-anim>
        <button class="tab" role="tab" data-action="att-tab" data-tab="harian" aria-selected="${S.tab === 'harian'}">Absensi harian</button>
        <button class="tab" role="tab" data-action="att-tab" data-tab="izin" aria-selected="${S.tab === 'izin'}">Izin &amp; sakit</button></div>
      <section class="card" data-anim data-pane="harian" ${S.tab !== 'harian' ? raw('hidden') : ''}>
        <div class="toolbar"><div class="field"><label class="sr-only" for="att-class">Kelas</label><select class="select" id="att-class">${CLASSES.map((c) => html`<option value="${c.id}" ${S.classId === c.id ? raw('selected') : ''}>${c.name}</option>`)}</select></div>
          ${rec ? '' : html`<span class="chip">Hanya lihat</span>`}</div>
        <div class="card__body" data-region="daily"></div></section>
      <section class="card" data-anim data-pane="izin" ${S.tab !== 'izin' ? raw('hidden') : ''}>
        <div class="card__head"><h2 class="card__title">Pengajuan izin &amp; sakit</h2>${can.approveLeave(r) ? '' : chip('Lihat status', '')}</div><div class="card__body card__body--flush" data-region="leave"></div></section>`;
  },

  async mount(root, ctx) {
    if (ctx.role === 'wali' || ctx.role === 'murid') {
      await Promise.all([
        ctx.load($('[data-region="month"]', root), async () => monthView(await get('attendance.mine'))),
        loadLeaves(ctx, root),
      ]);
      return;
    }
    $('#att-class', root).addEventListener('change', (e) => { S.classId = e.target.value; loadDaily(ctx, root); });
    root._attCtx = ctx;
    await Promise.all([loadDaily(ctx, root), loadLeaves(ctx, root)]);
  },
};

registerActions({
  'att-set': (el) => {
    sheet[el.dataset.sid] = el.dataset.st;
    $$('[data-action="att-set"]', el.parentElement).forEach((b) => b.setAttribute('aria-pressed', String(b === el)));
    summary();
  },
  'att-all': () => { Object.keys(sheet).forEach((k) => { sheet[k] = 'H'; }); $$('[data-action="att-set"]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.st === 'H'))); summary(); toast('Semua siswa ditandai hadir (belum disimpan).', { tone: 'info' }); },
  'att-save': () => toast('Demo: absensi tampil sebagai tersimpan, tetapi tidak ditulis ke database (belum ada backend).', { tone: 'ok' }),
  'att-tab': (el) => {
    S.tab = el.dataset.tab;
    $$('[data-action="att-tab"]').forEach((b) => b.setAttribute('aria-selected', String(b === el)));
    $$('[data-pane]').forEach((p) => { p.hidden = p.dataset.pane !== S.tab; });
  },
  'leave-new': () => requestForm(),
  'leave-ok': (el) => toast(`Demo: pengajuan ${el.dataset.name} ditandai disetujui (tidak tersimpan).`, { tone: 'ok' }),
  'leave-no': (el) => toast(`Demo: pengajuan ${el.dataset.name} ditandai ditolak (tidak tersimpan).`, { tone: 'warn' }),
});
void alertBox;
