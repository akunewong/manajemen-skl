/** Nilai dan rapor (mode API). Guru/staf: komponen, input nilai, finalisasi, rapor. Wali/Murid: nilai FINAL dan rapor terbit. Rumus dan hak akses di backend. */
import { html, setHTML } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, table, chip, field } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { can } from '../../permission/access.js';
import { crumbsFor } from '../shared.js';
import { formModal } from './akun.js';
import { sheet } from './keuangan.js';

const TYPES = ['TUGAS', 'UH', 'PTS', 'PAS', 'PRAKTIK', 'SIKAP', 'LAINNYA'];
const RC = { DRAFT: ['Draf', 'warn'], FINALIZED: ['Final', 'info'], PUBLISHED: ['Terbit', 'ok'] };
const val = (p, id) => p.querySelector('#' + id).value.trim();
const input = (id, label, type = 'text', value = '') => field({ id, label, children: html`<input class="input" id="${id}" type="${type}" value="${value ?? ''}" step="any">` });
const select = (id, label, opts) => field({ id, label, children: html`<select class="select" id="${id}">${opts.map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>` });
const done = (res, msg) => { if (res.ok) toast(msg, { tone: 'ok' }); return res; };
const btn = (k, label, id = '') => html`<button type="button" class="btn btn--sm" data-nl="${k}" data-id="${id}">${label}</button>`;
const ask = (title, body, run, onDone) => formModal({ title, submitLabel: title, body, run, onDone });

const rapor = (r) => sheet(`Rapor · ${r.studentName}`, html`<div class="stack">
  ${table({ caption: 'Nilai mapel', rows: r.subjects, cols: [{ label: 'Mapel', render: (x) => x.subjectName }, { label: 'Rata-rata', render: (x) => html`${x.average ?? '—'} ${x.complete ? '' : chip('Belum lengkap', 'warn')}` }] })}
  <p>Rata-rata: <b>${r.averageScore ?? '—'}</b> · Peringkat: <b>${r.rank ?? '—'}</b></p>
  ${r.attendance?.counts ? html`<p class="small">Kehadiran: ${Object.entries(r.attendance.counts).map(([k, v]) => `${k} ${v}`).join(', ')}</p>` : ''}
  <p>Catatan wali kelas: ${r.homeroomNotes || '—'}</p></div>`);

export default {
  render(ctx) {
    const staff = can.editGrades(ctx.role);
    return html`${pageHead({ crumbs: crumbsFor('Nilai'), title: 'Nilai dan Rapor' })}<div class="stack">
      <section class="card card--pad"><div class="form-grid form-grid--2" data-region="filter"></div>${staff ? html`<div class="row" style="gap:.35rem;flex-wrap:wrap">${btn('add', 'Tambah komponen')}${btn('sum', 'Rekap rata-rata')}${btn('build', 'Susun rapor kelas')}</div>` : ''}</section>
      ${staff ? html`<section class="card"><div class="card__head"><h2 class="card__title">Komponen nilai</h2></div><div class="card__body card__body--flush" data-region="comp"></div></section>` : html`<section class="card"><div class="card__head"><h2 class="card__title">Nilai</h2></div><div class="card__body card__body--flush" data-region="comp"></div></section>`}
      <section class="card"><div class="card__head"><h2 class="card__title">Rapor</h2></div><div class="card__body card__body--flush" data-region="rc"></div></section></div>`;
  },
  async mount(root, ctx) {
    const staff = can.editGrades(ctx.role), approve = can.manageFinance(ctx.role); // staf pusat (admin/kepsek/operator)
    let classes = [], subjects = [], students = [], comps = [], cards = [];
    const sel = (id) => root.querySelector('#' + id)?.value || '';

    async function components() {
      await ctx.load(root.querySelector('[data-region="comp"]'), async () => {
        if (staff) {
          comps = (await get('gradecomp.list', { classId: sel('n-class'), subjectId: sel('n-subj') })).items;
          return table({ caption: 'Komponen', rows: comps, cols: [
            { label: 'Komponen', render: (c) => html`<b>${c.name}</b><div class="small muted">${c.type} · maks ${c.maxScore}</div>` }, { label: 'Bobot', render: (c) => `${c.weight}%` },
            { label: '', cls: 'col-act', render: (c) => html`${btn('input', 'Isi nilai', c.componentId)}${btn('final', 'Finalkan', c.componentId)}${approve ? btn('reopen', 'Buka kembali', c.componentId) : ''}` }] });
        }
        const s = students.find((x) => x.student_id === sel('n-student'));
        if (!s) return html`<p class="muted card__body">Data siswa belum tertaut.</p>`;
        const [g, c] = await Promise.all([get('grade.list', { studentId: s.student_id }), get('gradecomp.list', { classId: s.class_id })]);
        return table({ caption: 'Nilai', rows: g.items, cols: [
          { label: 'Mapel', render: (x) => { const k = c.items.find((i) => i.componentId === x.componentId); return subjects.find((m) => m.subject_id === k?.subjectId)?.subject_name || '—'; } },
          { label: 'Komponen', render: (x) => c.items.find((i) => i.componentId === x.componentId)?.name || '—' }, { label: 'Nilai', render: (x) => x.score }] });
      });
    }
    const reports = () => ctx.load(root.querySelector('[data-region="rc"]'), async () => {
      const q = staff ? { classId: sel('n-class') } : { studentId: sel('n-student') };
      cards = Object.values(q)[0] ? (await get('reportcard.list', q)).items : [];
      return table({ caption: 'Rapor', rows: cards, cols: [
        { label: 'Siswa', render: (r) => r.studentName }, { label: 'Status', render: (r) => chip(...RC[r.status]) }, { label: 'Rata-rata', render: (r) => r.averageScore ?? '—' },
        { label: '', cls: 'col-act', render: (r) => { const i = r.reportCardId; return html`${btn('view', 'Lihat', i)}${!staff ? '' : r.status === 'DRAFT' ? html`${btn('notes', 'Catatan', i)}${btn('finalize', 'Finalkan', i)}` : html`${r.status === 'FINALIZED' && approve ? btn('publish', 'Terbitkan', i) : ''}${ctx.role === 'admin' ? btn('revert', 'Kembalikan', i) : ''}`}`; } }] });
    });
    const reload = () => { components(); reports(); };

    async function inputScores(c) {
      const res = await call('grade.list', { componentId: c.componentId }); if (!res.ok) return toast(res.error, { tone: 'bad' });
      const have = Object.fromEntries(res.data.items.map((g) => [g.studentId, g]));
      const list = students.filter((s) => s.class_id === c.classId && s.status === 'ACTIVE');
      formModal({
        title: `Nilai ${c.name}`, description: 'Kolom kosong dilewati. Disimpan sebagai draf.', submitLabel: 'Simpan',
        body: html`<div class="stack">${list.map((s, i) => input(`g-${i}`, `${s.full_name}${have[s.student_id]?.status === 'FINAL' ? ' (final)' : ''}`, 'number', have[s.student_id]?.score))}</div>`,
        run: async (p) => {
          const entries = list.map((s, i) => ({ s, v: val(p, `g-${i}`) })).filter((x) => x.v !== '' && Number(x.v) !== have[x.s.student_id]?.score)
            .map((x) => ({ studentId: x.s.student_id, score: Number(x.v), ...(have[x.s.student_id]?.notes ? { notes: have[x.s.student_id].notes } : {}) }));
          if (!entries.length) return { error: 'Tidak ada perubahan.' };
          return done(await call('grade.save', { componentId: c.componentId, entries }), 'Nilai disimpan.');
        },
      });
    }

    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-nl]'); if (!b) return;
      const k = b.dataset.nl, id = b.dataset.id, c = comps.find((x) => x.componentId === id), r = cards.find((x) => x.reportCardId === id);
      if (k === 'add') ask('Tambah komponen', html`<div class="stack">${input('c-name', 'Nama')}${select('c-type', 'Jenis', TYPES.map((t) => [t, t]))}${input('c-w', 'Bobot (%)', 'number')}${input('c-max', 'Nilai maksimal', 'number', 100)}</div>`,
        async (p) => done(await call('gradecomp.create', { classId: sel('n-class'), subjectId: sel('n-subj'), name: val(p, 'c-name'), type: val(p, 'c-type'), weight: Number(val(p, 'c-w')), maxScore: Number(val(p, 'c-max')) }), 'Komponen dibuat.'), components);
      else if (k === 'input' && c) inputScores(c);
      else if (k === 'final' && c) ask('Finalkan', html`<p>Finalkan semua nilai draf <b>${c.name}</b>? Guru tidak bisa mengubahnya lagi.</p>`, async () => done(await call('grade.finalize', { componentId: id }), 'Nilai difinalkan.'), components);
      else if (k === 'reopen' && c) ask('Buka kembali', html`<div class="stack">${select('o-st', 'Siswa', students.filter((s) => s.class_id === c.classId).map((s) => [s.student_id, s.full_name]))}${input('o-why', 'Alasan')}</div>`,
        async (p) => done(await call('grade.reopen', { componentId: id, studentId: val(p, 'o-st'), reason: val(p, 'o-why') }), 'Nilai dibuka kembali.'));
      else if (k === 'sum') { const res = await call('grade.summary', { classId: sel('n-class'), subjectId: sel('n-subj') }); if (!res.ok) return toast(res.error, { tone: 'bad' }); sheet('Rekap rata-rata', table({ caption: 'Rekap', rows: res.data.items, cols: [{ label: 'Siswa', render: (x) => x.fullName }, { label: 'Rata-rata', render: (x) => x.average ?? '—' }] })); }
      else if (k === 'build') ask('Susun rapor', html`<p>Susun atau perbarui rapor draf kelas ini dari nilai final semester aktif.</p>`, async () => done(await call('reportcard.build', { classId: sel('n-class') }), 'Rapor disusun.'), reports);
      else if (k === 'view' && r) rapor(r);
      else if (k === 'notes' && r) ask('Simpan catatan', input('r-n', 'Catatan wali kelas', 'text', r.homeroomNotes), async (p) => done(await call('reportcard.setNotes', { id, notes: val(p, 'r-n') }), 'Catatan disimpan.'), reports);
      else if ((k === 'finalize' || k === 'publish') && r) ask(k === 'publish' ? 'Terbitkan' : 'Finalkan', html`<p>Rapor <b>${r.studentName}</b></p>`, async () => done(await call(`reportcard.${k}`, { id }), 'Status diperbarui.'), reports);
      else if (k === 'revert' && r) ask('Kembalikan ke draf', input('r-why', 'Alasan'), async (p) => done(await call('reportcard.revert', { id, reason: val(p, 'r-why') }), 'Dikembalikan ke draf.'), reports);
    }, { signal: ctx.signal });

    const [cl, su, st] = await Promise.all([staff ? call('master.classes.list') : { ok: false }, call('master.subjects.list'), call('master.students.list')]);
    if (ctx.stale()) return;
    classes = cl.ok ? cl.data.items.filter((x) => x.status === 'ACTIVE') : []; subjects = su.ok ? su.data.items : []; students = st.ok ? st.data.items : [];
    const filter = root.querySelector('[data-region="filter"]');
    setHTML(filter, staff ? html`${select('n-class', 'Kelas', classes.map((c) => [c.class_id, c.class_name]))}${select('n-subj', 'Mapel', subjects.map((s) => [s.subject_id, s.subject_name]))}` : select('n-student', 'Siswa', students.map((s) => [s.student_id, s.full_name])));
    filter.addEventListener('change', reload);
    reload();
  },
};
