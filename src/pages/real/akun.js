/** Kelola Akun (mode API, khusus Admin): daftar akun, tambah akun staf, reset password, aktif/nonaktif, tautkan ke data master. Semua hak akses ditegakkan backend. */
import { html, setHTML } from '../../utils/dom.js';
import { call } from '../../api/client.js';
import { pageHead, table, chip, alertBox, field } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { crumbsFor } from '../shared.js';

const ROLE_LABEL = { ADMIN: 'Admin', KEPALA_SEKOLAH: 'Kepala Sekolah', OPERATOR: 'Operator', GURU: 'Guru', WALI_MURID: 'Wali Murid', MURID: 'Murid' };
const STAFF_ROLES = ['GURU', 'KEPALA_SEKOLAH', 'OPERATOR'];
const KIND_BY_ROLE = { GURU: 'teachers', KEPALA_SEKOLAH: 'teachers', OPERATOR: 'teachers', MURID: 'students', WALI_MURID: 'parents' };
const KIND_MAP = { TEACHER: 'teachers', STUDENT: 'students', PARENT: 'parents' }; // bentuk jenis tautan dari backend
const NAME_KEY = { teachers: 'full_name', students: 'full_name', parents: 'full_name' };
const STATUS = { ACTIVE: ['Aktif', 'ok'], INACTIVE: ['Nonaktif', 'warn'], SUSPENDED: ['Ditangguhkan', 'bad'] };
const state = { q: '', role: '', items: [], masters: { teachers: [], students: [], parents: [] } };

async function loadMasters() {
  const kinds = ['teachers', 'students', 'parents'];
  const res = await Promise.all(kinds.map((k) => call(`master.${k}.list`, {})));
  kinds.forEach((k, i) => { state.masters[k] = res[i].ok ? res[i].data.items : []; });
}
const masterName = (kind, id) => { const m = (state.masters[KIND_MAP[kind] || kind] || []).find((x) => x[Object.keys(x).find((k) => k.endsWith('_id'))] === id); return m ? m[NAME_KEY[kind]] : ''; };
const idOf = (kind, m) => m[{ teachers: 'teacher_id', students: 'student_id', parents: 'parent_id' }[kind]];

function showSecret(title, username, pw) {
  openModal({
    title, description: 'Catat sekarang: password sementara ini TIDAK akan ditampilkan lagi.',
    body: html`<div class="stack"><dl class="dl"><dt>Username</dt><dd><b>${username}</b></dd><dt>Password sementara</dt><dd><code id="tmp-pw" class="num" style="font-size:1.15rem;user-select:all">${pw}</code></dd></dl>
      ${alertBox('warn', 'alert', 'Berikan lewat jalur pribadi. Saat pertama masuk, pengguna wajib menggantinya.')}</div>`,
    footer: html`<button type="button" class="btn" data-copy>Salin password</button><button type="button" class="btn btn--primary" data-close>Selesai</button>`,
    onOpen: (dlg) => dlg.querySelector('[data-copy]').addEventListener('click', async () => { try { await navigator.clipboard.writeText(pw); toast('Password disalin.', { tone: 'ok' }); } catch (_) { const r = document.createRange(); r.selectNodeContents(dlg.querySelector('#tmp-pw')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); toast('Tekan Ctrl+C untuk menyalin.', { tone: 'info' }); } }),
  });
}

/** Modal dengan aksi async: kesalahan server tampil di dalam modal; tertutup hanya bila berhasil. */
export function formModal({ title, description, body, submitLabel, run, onDone }) {
  let closeFn = null;
  openModal({
    title, description, body: html`${body}<p class="field__error" data-form-err role="alert" hidden></p>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary" data-submit>${submitLabel}</button>`,
    onOpen: (dlg, panel, close) => { closeFn = close; const f = panel.querySelector('input,select'); if (f) f.focus(); },
    onSubmit: (panel) => {
      const err = panel.querySelector('[data-form-err]'), btn = panel.querySelector('[data-submit]'); err.hidden = true; btn.disabled = true;
      Promise.resolve(run(panel)).then((res) => { btn.disabled = false; if (res && res.error) { err.textContent = res.error; err.hidden = false; } else { closeFn && closeFn('ok'); onDone && onDone(res); } });
      return false;
    },
  });
}

function addAccount(reload) {
  const unlinkedTeachers = () => state.masters.teachers.filter((t) => !t.user_id && t.status === 'ACTIVE');
  formModal({
    title: 'Tambah akun staf', description: 'Untuk Guru, Kepala Sekolah, dan Operator. Wali murid dan murid mendaftar sendiri.', submitLabel: 'Buat akun',
    body: html`<div class="form-grid form-grid--2">
      ${field({ id: 'ak-name', label: 'Nama lengkap', children: html`<input class="input" id="ak-name" maxlength="80" autocomplete="off" required>` })}
      ${field({ id: 'ak-user', label: 'Username', hint: 'Huruf kecil, angka, titik atau garis bawah.', children: html`<input class="input" id="ak-user" maxlength="30" autocapitalize="none" spellcheck="false" autocomplete="off" required>` })}
      ${field({ id: 'ak-role', label: 'Role', children: html`<select class="select" id="ak-role">${STAFF_ROLES.map((r) => html`<option value="${r}">${ROLE_LABEL[r]}</option>`)}</select>` })}
      ${field({ id: 'ak-teacher', label: 'Tautkan ke data guru (opsional)', hint: 'Tanpa tautan, guru tidak melihat data kelas.', children: html`<select class="select" id="ak-teacher"><option value="">— belum ditautkan —</option>${unlinkedTeachers().map((t) => html`<option value="${t.teacher_id}">${t.full_name}</option>`)}</select>` })}
    </div>`,
    run: async (panel) => {
      const full = panel.querySelector('#ak-name').value.trim(), user = panel.querySelector('#ak-user').value.trim().toLowerCase(), role = panel.querySelector('#ak-role').value, tid = panel.querySelector('#ak-teacher').value;
      if (!full || !user) return { error: 'Nama lengkap dan username wajib diisi.' };
      const payload = { username: user, fullName: full, role }; if (tid) payload.teacherId = tid;
      const res = await call('account.create', payload); if (!res.ok) return res;
      showSecret('Akun berhasil dibuat', res.data.username, res.data.temporaryPassword); return res;
    },
    onDone: reload,
  });
}

function resetPassword(item, reload) {
  formModal({
    title: `Reset password ${item.username}`, description: 'Password lama langsung tidak berlaku dan semua sesi pengguna dikeluarkan.', submitLabel: 'Reset password',
    body: html`<p>Buat password sementara baru untuk <b>${item.fullName}</b>?</p>`,
    run: async () => { const res = await call('auth.resetPassword', { userId: item.userId }); if (!res.ok) return res; showSecret('Password direset', item.username, res.data.temporaryPassword); return res; }, onDone: reload,
  });
}

function toggleStatus(item, reload) {
  const to = item.accountStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
  formModal({
    title: to === 'ACTIVE' ? `Aktifkan ${item.username}` : `Nonaktifkan ${item.username}`, submitLabel: to === 'ACTIVE' ? 'Aktifkan' : 'Nonaktifkan',
    description: to === 'ACTIVE' ? '' : 'Pengguna langsung keluar dari semua sesi dan tidak bisa masuk sampai diaktifkan lagi.',
    body: html`<p>${to === 'ACTIVE' ? 'Aktifkan kembali' : 'Nonaktifkan'} akun <b>${item.fullName}</b>?</p>`,
    run: async () => { const res = await call('account.setStatus', { userId: item.userId, status: to }); if (!res.ok) return res; toast(to === 'ACTIVE' ? 'Akun diaktifkan.' : 'Akun dinonaktifkan.', { tone: 'ok' }); return res; }, onDone: reload,
  });
}

function linkAccount(item, reload) {
  const role = item.roles.find((r) => KIND_BY_ROLE[r]), kind = KIND_BY_ROLE[role];
  if (!kind) return;
  const cur = item.link && item.link.profileId, list = state.masters[kind].filter((m) => (!m.user_id || idOf(kind, m) === cur) && m.status === 'ACTIVE');
  formModal({
    title: `Tautkan ${item.username}`, description: `Pilih data ${kind === 'teachers' ? 'guru' : kind === 'students' ? 'siswa' : 'wali'} yang menjadi pemilik akun ini.`, submitLabel: 'Simpan tautan',
    body: html`${field({ id: 'lk-p', label: 'Data master', children: html`<select class="select" id="lk-p"><option value="">— lepas tautan —</option>${list.map((m) => html`<option value="${idOf(kind, m)}" ${idOf(kind, m) === cur ? 'selected' : ''}>${m.full_name}</option>`)}</select>` })}`,
    run: async (panel) => { const v = panel.querySelector('#lk-p').value; const res = await call('account.link', { userId: item.userId, profileId: v || null }); if (!res.ok) return res; toast(v ? 'Akun tertaut.' : 'Tautan dilepas.', { tone: 'ok' }); return res; }, onDone: reload,
  });
}

function rows() {
  return table({
    caption: 'Daftar akun', rows: state.items,
    cols: [
      { label: 'Nama', render: (r) => html`<b>${r.fullName}</b><div class="small muted">${r.username}</div>` },
      { label: 'Role', render: (r) => r.roles.map((x) => chip(ROLE_LABEL[x] || x, 'primary')) },
      { label: 'Status', render: (r) => { const s = STATUS[r.accountStatus] || [r.accountStatus, '']; return chip(s[0], s[1]); } },
      { label: 'Tautan data', render: (r) => { const k = r.link; if (!k) return html`<span class="muted">—</span>`; if (!k.linked) return chip('Belum tertaut', 'warn'); const n = masterName(k.kind, k.profileId); return html`${chip('Tertaut', 'ok')} <span class="small">${n}</span>`; } },
      { label: 'Masuk terakhir', render: (r) => (r.lastLoginAt ? r.lastLoginAt.slice(0, 16).replace('T', ' ') : html`<span class="muted">belum pernah</span>`) },
      { label: '', cls: 'col-act', render: (r) => r.roles.includes('ADMIN') ? '' : html`<div class="row" style="gap:.35rem;flex-wrap:wrap">
        ${r.link ? html`<button class="btn btn--sm" data-akun="link" data-id="${r.userId}">Tautkan</button>` : ''}
        <button class="btn btn--sm" data-akun="reset" data-id="${r.userId}">Reset password</button>
        <button class="btn btn--sm" data-akun="status" data-id="${r.userId}">${r.accountStatus === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}</button></div>` },
    ],
  });
}

export default {
  render() {
    return html`${pageHead({ crumbs: crumbsFor('Kelola Akun'), title: 'Kelola Akun', subtitle: 'Akun Guru, Kepala Sekolah, dan Operator dibuat di sini. Wali murid dan murid mendaftar sendiri.',
      actions: html`<button class="btn btn--primary" data-akun="add">${icon('plus', 18)} Tambah akun</button>` })}
    <div class="stack"><section class="card card--pad" data-anim><div class="form-grid form-grid--2">
      ${field({ id: 'fl-q', label: 'Cari nama/username', children: html`<input class="input" id="fl-q" type="search" maxlength="40" autocomplete="off">` })}
      ${field({ id: 'fl-role', label: 'Role', children: html`<select class="select" id="fl-role"><option value="">Semua</option>${Object.keys(ROLE_LABEL).map((r) => html`<option value="${r}">${ROLE_LABEL[r]}</option>`)}</select>` })}
    </div></section>
    <section class="card" data-anim><div class="card__head"><h2 class="card__title">Akun pengguna</h2></div><div class="card__body card__body--flush" data-region="acc"></div></section></div>`;
  },
  async mount(root, ctx) {
    const region = root.querySelector('[data-region="acc"]');
    const reload = () => ctx.load(region, async () => {
      const res = await call('account.list', { q: state.q || undefined, role: state.role || undefined });
      if (!res.ok) throw Object.assign(new Error(res.error || 'Gagal memuat akun.'), { code: res.code });
      state.items = res.data.items; return rows();
    });
    await loadMasters(); await reload();
    let tm = null;
    root.querySelector('#fl-q').addEventListener('input', (e) => { clearTimeout(tm); tm = setTimeout(() => { state.q = e.target.value.trim(); reload(); }, 350); });
    root.querySelector('#fl-role').addEventListener('change', (e) => { state.role = e.target.value; reload(); });
    const refresh = async () => { await loadMasters(); await reload(); };
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-akun]'); if (!b) return;
      const item = state.items.find((x) => x.userId === b.dataset.id), k = b.dataset.akun;
      if (k === 'add') addAccount(refresh); else if (k === 'reset' && item) resetPassword(item, reload); else if (k === 'status' && item) toggleStatus(item, reload); else if (k === 'link' && item) linkAccount(item, refresh);
    }, { signal: ctx.signal });
  },
};
