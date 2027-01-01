/** Absensi + izin/sakit (mode API). Guru/staf: sesi dan pencatatan. Wali/Murid: rekap dan pengajuan izin. Staf pusat meninjau izin. Hak akses ditegakkan backend. */
import { html, setHTML } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, table, chip, field } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { can } from '../../permission/access.js';
import { isoDate, addDays } from '../../utils/format.js';
import { crumbsFor } from '../shared.js';
import { formModal } from './akun.js';
import { sheet, fileToProof, tooBig } from './keuangan.js';

const ST = ['HADIR', 'TERLAMBAT', 'SAKIT', 'IZIN', 'ALPA'];
const LV = { PENDING: ['Menunggu', 'warn'], APPROVED: ['Disetujui', 'ok'], REJECTED: ['Ditolak', 'bad'], CANCELLED: ['Dibatalkan', ''] };
const val = (p, id) => p.querySelector('#' + id).value.trim();
const input = (id, label, type = 'text', value = '') => field({ id, label, children: html`<input class="input" id="${id}" type="${type}" value="${value}" maxlength="500">` });
const select = (id, label, opts, cur = '') => field({ id, label, children: html`<select class="select" id="${id}">${opts.map(([v, l]) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`)}</select>` });
const done = (res, msg) => { if (res.ok) toast(msg, { tone: 'ok' }); return res; };
const fail = (res) => toast(res.error || 'Gagal.', { tone: 'bad' });

export default {
  render(ctx) {
    const rec = can.recordAttendance(ctx.role), ask = can.requestLeave(ctx.role), today = isoDate(new Date());
    return html`${pageHead({ crumbs: crumbsFor('Absensi'), title: 'Absensi', actions: rec ? html`<button class="btn btn--primary" data-ab="open">Buka sesi</button>` : ask ? html`<button class="btn btn--primary" data-ab="ask">Ajukan izin/sakit</button>` : '' })}
      <div class="stack"><section class="card card--pad"><div class="form-grid form-grid--2">${rec ? input('ab-date', 'Tanggal sesi', 'date', today) : html`${input('ab-from', 'Rekap dari', 'date', isoDate(addDays(new Date(), -30)))}${input('ab-to', 'sampai', 'date', today)}`}</div></section>
      <section class="card"><div class="card__head"><h2 class="card__title">${rec ? 'Sesi absensi' : 'Rekap kehadiran'}</h2></div><div class="card__body card__body--flush" data-region="main"></div></section>
      <section class="card"><div class="card__head"><h2 class="card__title">Izin dan sakit</h2></div><div class="card__body card__body--flush" data-region="leave"></div></section></div>`;
  },
  async mount(root, ctx) {
    const rec = can.recordAttendance(ctx.role), approve = can.approveLeave(ctx.role), ask = can.requestLeave(ctx.role);
    let classes = [], leaves = [];
    const q = (id) => root.querySelector('#' + id).value;
    const btn = (k, label, id = '') => html`<button class="btn btn--sm" data-ab="${k}" data-id="${id}">${label}</button>`;
    const main = () => ctx.load(root.querySelector('[data-region="main"]'), async () => {
      if (rec) {
        const [c, r] = await Promise.all([get('master.classes.list'), get('attendance.session.list', { date: q('ab-date'), limit: 100 })]);
        classes = c.items;
        const name = (id) => classes.find((c) => c.class_id === id)?.class_name || id;
        return table({ caption: 'Sesi', rows: r.items, cols: [
          { label: 'Kelas', render: (s) => name(s.classId) }, { label: 'Jenis', render: (s) => (s.type === 'DAILY' ? 'Harian' : 'Per mapel') },
          { label: 'Status', render: (s) => (s.status === 'CLOSED' ? chip('Ditutup', '') : chip('Terbuka', 'ok')) },
          { label: '', cls: 'col-act', render: (s) => btn('roster', 'Buka daftar', s.sessionId) }] });
      }
      const r = await get('attendance.summary', { from: q('ab-from'), to: q('ab-to') });
      return table({ caption: 'Rekap', rows: r.items, cols: [{ label: 'Nama', render: (x) => x.fullName }, ...ST.map((k) => ({ label: k[0] + k.slice(1).toLowerCase(), cls: 'col-num', render: (x) => x.counts[k] }))] });
    });
    const leaveList = () => ctx.load(root.querySelector('[data-region="leave"]'), async () => {
      leaves = (await get('leave.list', { limit: 100 })).items;
      return table({ caption: 'Izin', rows: leaves, cols: [
        { label: 'Siswa', render: (l) => html`<b>${l.studentName}</b><div class="small muted">${l.leaveType === 'SAKIT' ? 'Sakit' : 'Izin'}${l.reason ? ` · ${l.reason}` : ''}</div>` },
        { label: 'Tanggal', render: (l) => `${l.startDate} – ${l.endDate}` },
        { label: 'Status', render: (l) => chip(...LV[l.status]) },
        { label: '', cls: 'col-act', render: (l) => html`<div class="row" style="gap:.35rem;flex-wrap:wrap">${l.hasAttachment ? btn('file', 'Lampiran', l.leaveRequestId) : ''}${l.status === 'PENDING' && approve ? btn('review', 'Tinjau', l.leaveRequestId) : ''}${l.status === 'PENDING' && ask ? btn('cancel', 'Batalkan', l.leaveRequestId) : ''}</div>` }] });
    });

    async function openSession() {
      const subj = await call('master.subjects.list'); if (!subj.ok) return fail(subj);
      formModal({
        title: 'Buka sesi absensi', submitLabel: 'Buka', description: 'Guru: sesi harian untuk wali kelas, per mapel untuk kelas yang diajar.',
        body: html`<div class="stack">${select('s-class', 'Kelas', classes.filter((c) => c.status === 'ACTIVE').map((c) => [c.class_id, c.class_name]))}${select('s-type', 'Jenis', [['DAILY', 'Harian'], ['SUBJECT', 'Per mapel']])}${select('s-subj', 'Mapel (hanya untuk per mapel)', [['', '—'], ...subj.data.items.map((s) => [s.subject_id, s.subject_name])])}</div>`,
        run: async (p) => {
          const payload = { classId: val(p, 's-class'), date: q('ab-date'), sessionType: val(p, 's-type') };
          if (payload.sessionType === 'SUBJECT') { if (!val(p, 's-subj')) return { error: 'Pilih mapel.' }; payload.subjectId = val(p, 's-subj'); }
          return done(await call('attendance.session.open', payload), 'Sesi dibuka.');
        },
        onDone: (res) => { main(); roster(res.data.session.sessionId); },
      });
    }
    async function roster(id) {
      const res = await call('attendance.session.get', { id }); if (!res.ok) return fail(res);
      const { session, students } = res.data, closed = session.status === 'CLOSED', locked = closed && !approve;
      let closing = false;
      formModal({
        title: `Absensi ${session.date}`, description: closed ? 'Sesi sudah ditutup.' : 'Siswa berizin sudah dipilihkan otomatis.', submitLabel: 'Simpan',
        body: html`<div class="stack">${students.map((s, i) => select(`r-${i}`, s.fullName, ST.map((k) => [k, k]), s.status || s.approvedLeave?.type || 'HADIR'))}${closed ? '' : html`<label class="row" style="gap:.3rem"><input type="checkbox" id="r-close"> Tutup sesi setelah disimpan</label>`}</div>`,
        run: async (p) => {
          if (locked) return { error: 'Sesi sudah ditutup. Hubungi Operator.' };
          const entries = students.map((s, i) => ({ studentId: s.studentId, status: val(p, `r-${i}`), ...(s.notes ? { notes: s.notes } : {}) }));
          closing = !!p.querySelector('#r-close')?.checked;
          const r = await call('attendance.record', { sessionId: id, entries }); if (!r.ok) return r;
          return done(closing ? await call('attendance.session.close', { id }) : r, closing ? 'Disimpan dan sesi ditutup.' : 'Absensi disimpan.');
        },
        onDone: main,
      });
    }
    async function askLeave() {
      const res = await call('master.students.list'); if (!res.ok) return fail(res);
      const today = isoDate(new Date());
      formModal({
        title: 'Ajukan izin/sakit', submitLabel: 'Kirim',
        body: html`<div class="stack">${select('l-st', 'Siswa', res.data.items.map((s) => [s.student_id, s.full_name]))}${select('l-type', 'Jenis', [['SAKIT', 'Sakit'], ['IZIN', 'Izin']])}<div class="form-grid form-grid--2">${input('l-start', 'Mulai', 'date', today)}${input('l-end', 'Selesai', 'date', today)}</div>${input('l-why', 'Alasan')}${field({ id: 'l-file', label: 'Lampiran (opsional, maks 5 MB)', children: html`<input class="input" id="l-file" type="file" accept="image/jpeg,image/png,application/pdf">` })}</div>`,
        run: async (p) => {
          const payload = { studentId: val(p, 'l-st'), leaveType: val(p, 'l-type'), startDate: val(p, 'l-start'), endDate: val(p, 'l-end'), reason: val(p, 'l-why') };
          const file = p.querySelector('#l-file').files[0];
          if (file) { if (tooBig(file, 5 * 1024 * 1024)) return { error: 'Lampiran melebihi 5 MB.' }; payload.attachment = await fileToProof(file); }
          return done(await call('leave.create', payload), 'Pengajuan terkirim.');
        },
        onDone: leaveList,
      });
    }
    const review = (l) => formModal({
      title: 'Tinjau pengajuan', description: `${l.studentName} · ${l.startDate} – ${l.endDate}`, submitLabel: 'Simpan',
      body: html`<div class="stack">${select('v-d', 'Keputusan', [['APPROVED', 'Setujui'], ['REJECTED', 'Tolak']])}${input('v-n', 'Catatan (wajib bila ditolak)')}</div>`,
      run: async (p) => done(await call('leave.review', { id: l.leaveRequestId, decision: val(p, 'v-d'), notes: val(p, 'v-n') }), 'Keputusan disimpan.'),
      onDone: leaveList,
    });
    const cancel = (l) => formModal({
      title: 'Batalkan pengajuan', submitLabel: 'Ya, batalkan', body: html`<p>Batalkan pengajuan ${l.startDate} – ${l.endDate}?</p>`,
      run: async () => done(await call('leave.cancel', { id: l.leaveRequestId }), 'Pengajuan dibatalkan.'), onDone: leaveList,
    });
    async function attachment(id) {
      const r = await call('leave.attachment.get', { id }); if (!r.ok) return fail(r);
      const a = r.data, src = `data:${a.mimeType};base64,${a.dataBase64}`;
      sheet('Lampiran', html`<p><a class="btn" href="${src}" download="lampiran.${a.mimeType.split('/')[1]}">Unduh lampiran</a></p>`);
    }

    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ab]'); if (!b) return;
      const k = b.dataset.ab, id = b.dataset.id, l = leaves.find((x) => x.leaveRequestId === id);
      if (k === 'open') openSession(); else if (k === 'roster') roster(id); else if (k === 'ask') askLeave(); else if (k === 'file') attachment(id); else if (k === 'review' && l) review(l); else if (k === 'cancel' && l) cancel(l);
    }, { signal: ctx.signal });
    root.querySelectorAll('#ab-date, #ab-from, #ab-to').forEach((el) => el.addEventListener('change', main));
    main(); leaveList();
  },
};
