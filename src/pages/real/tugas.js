/** Tugas (mode API). Guru/staf: buat, terbitkan, nilai. Murid: kumpulkan. Wali: lihat hasil anak. Hak akses ditegakkan backend. */
import { html } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, table, chip, field } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { can } from '../../permission/access.js';
import { crumbsFor } from '../shared.js';
import { formModal } from './akun.js';
import { sheet, fileToProof, tooBig } from './keuangan.js';
import { openFile, uploadForm } from './konten.js';

const ST = { DRAFT: ['Draf', 'warn'], PUBLISHED: ['Terbit', 'ok'], CLOSED: ['Ditutup', ''], ARCHIVED: ['Diarsipkan', ''], NOT_SUBMITTED: ['Belum mengumpulkan', 'warn'], SUBMITTED: ['Dikumpulkan', 'info'], GRADED: ['Dinilai', 'ok'], RETURNED: ['Dikembalikan', 'warn'] };
const NEXT = { DRAFT: [['PUBLISHED', 'Terbitkan'], ['ARCHIVED', 'Arsipkan']], PUBLISHED: [['CLOSED', 'Tutup'], ['ARCHIVED', 'Arsipkan']], CLOSED: [['PUBLISHED', 'Buka lagi'], ['ARCHIVED', 'Arsipkan']] };
const badge = (s) => chip(...(ST[s] || [s, '']));
const val = (p, id) => p.querySelector('#' + id).value.trim();
const input = (id, label, type = 'text', value = '') => field({ id, label, children: html`<input class="input" id="${id}" type="${type}" value="${value ?? ''}">` });
const area = (id, label, value = '') => field({ id, label, children: html`<textarea class="input" id="${id}" rows="4">${value ?? ''}</textarea>` });
const select = (id, label, opts, cur = '') => field({ id, label, children: html`<select class="select" id="${id}">${opts.map(([v, l]) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`)}</select>` });
const done = (res, msg) => { if (res.ok) toast(msg, { tone: 'ok' }); return res; };
const fail = (res) => toast(res.error || 'Gagal.', { tone: 'bad' });
const btn = (k, label, id = '', to = '') => html`<button type="button" class="btn btn--sm" data-tg="${k}" data-k="${k}" data-id="${id}" data-to="${to}">${label}</button>`;
const download = async (action, payload) => {
  const r = await call(action, payload); if (!r.ok) return fail(r);
  const f = r.data; if (!f.dataBase64) return toast('Berkas tidak ada.', { tone: 'warn' });
  openFile('Berkas', f.mimeType, f.dataBase64, f.fileName || `berkas.${f.mimeType === 'application/pdf' ? 'pdf' : f.mimeType.split('/')[1].slice(-4)}`);
};

async function taskForm(t, reload) {
  let cls = [], sub = [];
  if (!t) {
    const [a, b] = await Promise.all([call('master.classes.list'), call('master.subjects.list')]); if (!a.ok || !b.ok) return fail(a.ok ? b : a);
    cls = a.data.items.filter((c) => c.status === 'ACTIVE').map((c) => [c.class_id, c.class_name]); sub = b.data.items.map((s) => [s.subject_id, s.subject_name]);
  }
  formModal({
    title: t ? 'Ubah tugas' : 'Tugas baru', submitLabel: 'Simpan',
    body: html`<div class="stack">${t ? '' : html`${select('t-class', 'Kelas', cls)}${select('t-subj', 'Mapel', sub)}`}${input('t-title', 'Judul', 'text', t?.title)}${area('t-desc', 'Petunjuk', t?.description)}${input('t-due', 'Batas waktu', 'datetime-local', t?.dueAt)}
      ${!t || t.status === 'DRAFT' ? html`${input('t-max', 'Nilai maksimal', 'number', t?.maxScore ?? 100)}${select('t-type', 'Bentuk jawaban', [['BOTH', 'Teks atau berkas'], ['TEXT', 'Teks saja'], ['FILE', 'Berkas saja']], t?.submissionType)}` : ''}
      <label class="row" style="gap:.3rem"><input type="checkbox" id="t-late" ${t?.allowLate ? 'checked' : ''}> Terima pengumpulan terlambat</label></div>`,
    run: async (p) => {
      const payload = { title: val(p, 't-title'), description: val(p, 't-desc'), dueAt: val(p, 't-due'), allowLate: p.querySelector('#t-late').checked };
      if (p.querySelector('#t-max')) Object.assign(payload, { maxScore: Number(val(p, 't-max')), submissionType: val(p, 't-type') });
      if (t) payload.id = t.taskId; else Object.assign(payload, { classId: val(p, 't-class'), subjectId: val(p, 't-subj') });
      return done(await call(t ? 'task.update' : 'task.create', payload), 'Tugas disimpan.');
    },
    onDone: reload,
  });
}

/** Staf: daftar pengumpulan satu tugas. */
async function submissions(t) {
  const res = await call('submission.list', { taskId: t.taskId }); if (!res.ok) return fail(res);
  const items = res.data.items;
  const grade = (sid) => {
    const x = items.find((i) => i.studentId === sid);
    formModal({
      title: `Nilai ${x.studentName}`, submitLabel: 'Simpan',
      body: html`<div class="stack"><p style="white-space:pre-wrap">${x.text || '(tanpa teks)'}</p>${select('g-kind', 'Tindakan', [['grade', 'Beri nilai'], ['return', 'Kembalikan untuk diperbaiki']])}${input('g-score', `Nilai (0–${t.maxScore})`, 'number', x.score)}${area('g-fb', 'Umpan balik', x.feedback)}</div>`,
      run: async (p) => {
        const kind = val(p, 'g-kind'), payload = { taskId: t.taskId, studentId: sid, feedback: val(p, 'g-fb') };
        if (kind === 'grade') { if (val(p, 'g-score') === '') return { error: 'Isi nilai.' }; payload.score = Number(val(p, 'g-score')); }
        return done(await call(`submission.${kind}`, payload), 'Disimpan.');
      },
      onDone: () => submissions(t),
    });
  };
  sheet(`Pengumpulan · ${t.title}`, table({ caption: 'Pengumpulan', rows: items, cols: [
    { label: 'Siswa', render: (x) => x.studentName }, { label: 'Status', render: (x) => html`${badge(x.status)}${x.isLate ? chip('Terlambat', 'bad') : ''}` }, { label: 'Nilai', render: (x) => x.score ?? '—' },
    { label: '', cls: 'col-act', render: (x) => (x.status === 'NOT_SUBMITTED' ? '' : html`${x.file ? btn('file', 'Berkas', x.studentId) : ''}${btn('grade', 'Nilai', x.studentId)}`) }] }),
  { grade, file: (sid) => download('submission.file.get', { taskId: t.taskId, studentId: sid }) });
}

/** Murid (dan wali, baca saja): jawaban sendiri. */
async function mine(t, canSubmit, studentId) {
  const res = await call('submission.get', studentId ? { taskId: t.taskId, studentId } : { taskId: t.taskId }); if (!res.ok) return fail(res);
  const s = res.data.submission, open = canSubmit && t.status === 'PUBLISHED' && s?.status !== 'GRADED';
  const info = html`<p>${badge(s?.status || 'NOT_SUBMITTED')} ${s?.score != null ? html`<b>Nilai ${s.score} / ${t.maxScore}</b>` : ''}</p>${s?.feedback ? html`<p>Umpan balik: ${s.feedback}</p>` : ''}${s?.file ? html`<p class="small">Berkas: ${s.file.fileName}</p>` : ''}`;
  if (!open) return sheet(t.title, html`<div class="stack">${info}<p style="white-space:pre-wrap">${s?.text || ''}</p></div>`);
  formModal({
    title: t.title, submitLabel: 'Kumpulkan',
    body: html`<div class="stack">${info}${t.submissionType !== 'FILE' ? area('a-text', 'Jawaban', s?.text) : ''}${t.submissionType !== 'TEXT' ? field({ id: 'a-file', label: 'Berkas (PDF, DOCX, JPG, PNG, maks 10 MB)', children: html`<input class="input" id="a-file" type="file" accept=".pdf,.docx,image/jpeg,image/png">` }) : ''}</div>`,
    run: async (p) => {
      const file = p.querySelector('#a-file')?.files[0];
      if (file) { if (tooBig(file, 10 * 1024 * 1024)) return { error: 'Berkas melebihi 10 MB.' }; const r = await call('submission.file.upload', { taskId: t.taskId, ...(await fileToProof(file)) }); if (!r.ok) return r; }
      const payload = { taskId: t.taskId }; if (p.querySelector('#a-text')) payload.text = val(p, 'a-text');
      return done(await call('submission.submit', payload), 'Tugas dikumpulkan.');
    },
  });
}

export default {
  render(ctx) {
    return html`${pageHead({ crumbs: crumbsFor('Tugas'), title: 'Tugas', actions: can.createAssignment(ctx.role) ? html`<button class="btn btn--primary" data-tg="add">Buat tugas</button>` : '' })}<div class="stack" data-region="list"></div>`;
  },
  async mount(root, ctx) {
    const staff = can.createAssignment(ctx.role), submit = can.submitAssignment(ctx.role);
    let items = [], kids = [];
    const list = () => ctx.load(root.querySelector('[data-region="list"]'), async () => {
      const [k, r] = await Promise.all([ctx.role === 'wali' ? get('master.students.list') : { items: [] }, get('task.list', { limit: 100 })]);
      kids = k.items; items = r.items;
      if (!items.length) return html`<p class="muted">Belum ada tugas.</p>`;
      return items.map((t) => html`<article class="card card--pad" data-item="${t.taskId}"><div class="row row--between" style="flex-wrap:wrap;gap:.5rem"><h2 class="card__title">${t.title}</h2>${badge(t.status)}</div>
        <p class="small muted">Batas ${t.dueAt.replace('T', ' ')}</p><p style="white-space:pre-wrap;overflow-wrap:anywhere">${t.description}</p>
        <div class="row" style="gap:.35rem;flex-wrap:wrap">${t.attachment ? btn('att', 'Lampiran', t.taskId) : ''}${staff ? html`${btn('subs', 'Pengumpulan', t.taskId)}${t.status !== 'ARCHIVED' ? html`${btn('edit', 'Ubah', t.taskId)}${btn('upload', 'Unggah lampiran', t.taskId)}${NEXT[t.status].map(([to, l]) => btn('status', l, t.taskId, to))}` : ''}`
          : ctx.role === 'wali' ? kids.filter((k) => k.class_id === t.classId).map((k) => btn('mine', `Hasil ${k.full_name}`, t.taskId, k.student_id)) : btn('mine', 'Jawaban saya', t.taskId)}</div></article>`);
    });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tg]'); if (!b) return;
      const k = b.dataset.tg, t = items.find((x) => x.taskId === b.dataset.id);
      if (k === 'add') return taskForm(null, list);
      if (!t) return;
      if (k === 'edit') taskForm(t, list);
      else if (k === 'subs') submissions(t);
      else if (k === 'mine') mine(t, submit, b.dataset.to);
      else if (k === 'att') download('task.attachment.get', { id: t.taskId });
      else if (k === 'upload') uploadForm({ title: 'Unggah lampiran', hint: 'PDF, DOCX, JPG, PNG, maksimal 10 MB.', accept: '.pdf,.docx,image/jpeg,image/png', maxMb: 10, action: 'task.attachment.upload', id: t.taskId, done: list });
      else if (k === 'status') formModal({ title: 'Ubah status', submitLabel: b.textContent, body: html`<p>${b.textContent}: <b>${t.title}</b>?</p>`, run: async () => done(await call('task.setStatus', { id: t.taskId, status: b.dataset.to }), 'Status diperbarui.'), onDone: list });
    }, { signal: ctx.signal });
    await list();
  },
};
