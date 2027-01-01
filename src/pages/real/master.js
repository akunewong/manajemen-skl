/** Master Data (mode API): tahun ajaran, semester, kelas, mapel, guru, siswa, wali, relasi wali-siswa, penugasan guru. Satu layar CRUD berbasis konfigurasi; validasi dan hak akses ditegakkan backend. */
import { html, setHTML } from '../../utils/dom.js';
import { call } from '../../api/client.js';
import { pageHead, table, chip, alertBox, field, emptyState } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { crumbsFor } from '../shared.js';

const WRITE_ROLES = ['admin', 'kepsek', 'operator'], PAGE = 50;
const GENDER = [['L', 'Laki-laki'], ['P', 'Perempuan']];
const STATUS_LABEL = { PLANNED: ['Direncanakan', 'info'], ACTIVE: ['Aktif', 'ok'], CLOSED: ['Ditutup', 'muted'], ARCHIVED: ['Diarsipkan', 'muted'], INACTIVE: ['Nonaktif', 'warn'], ALUMNI: ['Alumni', 'info'], TRANSFERRED_OUT: ['Pindah keluar', 'muted'], RESIGNED: ['Berhenti', 'muted'] };
const TRANSITION_LABEL = { ACTIVE: 'Aktifkan', CLOSED: 'Tutup', ARCHIVED: 'Arsipkan', INACTIVE: 'Nonaktifkan', ALUMNI: 'Jadikan alumni', TRANSFERRED_OUT: 'Pindah keluar', RESIGNED: 'Berhenti' };
const LIFE = { PLANNED: ['ACTIVE'], ACTIVE: ['CLOSED'] }, TOGGLE_A = { ACTIVE: ['ARCHIVED'], ARCHIVED: ['ACTIVE'] }, TOGGLE_I = { ACTIVE: ['INACTIVE'], INACTIVE: ['ACTIVE'] };

/* f: key, label, type (text|number|date|select|bool), req, opts (array [v,l] atau nama lookup), imm (tak dapat diubah), ph/hint */
const ENTS = {
  academicYears: { label: 'Tahun ajaran', add: 'Tambah tahun ajaran', trans: LIFE,
    f: [{ k: 'name', l: 'Nama', req: 1, ph: '2026/2027' }, { k: 'start_date', l: 'Mulai', t: 'date', req: 1 }, { k: 'end_date', l: 'Selesai', t: 'date', req: 1 }],
    cols: [['Tahun ajaran', (r) => html`<b>${r.name}</b>`], ['Mulai', (r) => r.start_date], ['Selesai', (r) => r.end_date]] },
  semesters: { label: 'Semester', add: 'Tambah semester', trans: LIFE, need: ['years'],
    f: [{ k: 'academic_year_id', l: 'Tahun ajaran', t: 'select', req: 1, o: 'years', imm: 1 }, { k: 'semester_number', l: 'Nomor', t: 'select', req: 1, o: [[1, '1 (Ganjil)'], [2, '2 (Genap)']], num: 1 }, { k: 'name', l: 'Nama', req: 1, ph: 'Ganjil' }, { k: 'start_date', l: 'Mulai', t: 'date', req: 1 }, { k: 'end_date', l: 'Selesai', t: 'date', req: 1 }],
    cols: [['Tahun ajaran', (r, L) => L.years[r.academic_year_id] || ''], ['Semester', (r) => html`<b>${r.name}</b> <span class="muted small">(${r.semester_number})</span>`], ['Mulai', (r) => r.start_date], ['Selesai', (r) => r.end_date]] },
  classes: { label: 'Kelas', add: 'Tambah kelas', trans: TOGGLE_A, need: ['years', 'teachers'],
    f: [{ k: 'academic_year_id', l: 'Tahun ajaran', t: 'select', req: 1, o: 'years', imm: 1 }, { k: 'class_name', l: 'Nama kelas', req: 1, ph: 'X-A' }, { k: 'grade_level', l: 'Tingkat (1–12)', t: 'number', req: 1, num: 1 }, { k: 'major', l: 'Peminatan' }, { k: 'homeroom_teacher_id', l: 'Wali kelas', t: 'select', o: 'teachers' }, { k: 'capacity', l: 'Kapasitas', t: 'number', num: 1 }, { k: 'room', l: 'Ruang' }],
    cols: [['Kelas', (r) => html`<b>${r.class_name}</b>`], ['Tingkat', (r) => r.grade_level], ['Tahun ajaran', (r, L) => L.years[r.academic_year_id] || ''], ['Wali kelas', (r, L) => L.teachers[r.homeroom_teacher_id] || '—'], ['Kapasitas', (r) => r.capacity || '—']] },
  subjects: { label: 'Mata pelajaran', add: 'Tambah mapel', trans: TOGGLE_I,
    f: [{ k: 'subject_code', l: 'Kode', req: 1, ph: 'MTK' }, { k: 'subject_name', l: 'Nama mapel', req: 1 }, { k: 'subject_group', l: 'Kelompok', t: 'select', req: 1, o: [['UMUM', 'Umum'], ['AGAMA', 'Agama'], ['PEMINATAN', 'Peminatan'], ['MUATAN_LOKAL', 'Muatan lokal'], ['LAINNYA', 'Lainnya']] }, { k: 'passing_grade', l: 'KKM (opsional)', t: 'number', num: 1 }],
    cols: [['Kode', (r) => r.subject_code], ['Mapel', (r) => html`<b>${r.subject_name}</b>`], ['Kelompok', (r) => r.subject_group], ['KKM', (r) => r.passing_grade || '—']] },
  teachers: { label: 'Guru', add: 'Tambah guru', trans: { ACTIVE: ['INACTIVE', 'RESIGNED'], INACTIVE: ['ACTIVE', 'RESIGNED'] }, search: 1,
    f: [{ k: 'full_name', l: 'Nama lengkap', req: 1 }, { k: 'gender', l: 'Jenis kelamin', t: 'select', req: 1, o: GENDER }, { k: 'employment_status', l: 'Status kepegawaian', t: 'select', req: 1, o: [['PNS', 'PNS'], ['PPPK', 'PPPK'], ['GTY', 'GTY'], ['GTT', 'GTT'], ['HONORER', 'Honorer'], ['LAINNYA', 'Lainnya']] }, { k: 'nip', l: 'NIP' }, { k: 'nuptk', l: 'NUPTK' }, { k: 'nik', l: 'NIK' }, { k: 'birth_place', l: 'Tempat lahir' }, { k: 'birth_date', l: 'Tanggal lahir', t: 'date' }, { k: 'phone', l: 'Telepon' }, { k: 'position', l: 'Jabatan' }, { k: 'join_date', l: 'Tanggal bergabung', t: 'date' }, { k: 'address', l: 'Alamat', wide: 1 }],
    cols: [['Nama', (r) => html`<b>${r.full_name}</b>`], ['NIP', (r) => r.nip || '—'], ['Kepegawaian', (r) => r.employment_status], ['Jabatan', (r) => r.position || '—']] },
  students: { label: 'Siswa', add: 'Tambah siswa', trans: { ACTIVE: ['ALUMNI', 'TRANSFERRED_OUT', 'INACTIVE'], INACTIVE: ['ACTIVE'] }, search: 1, need: ['years', 'classes'],
    f: [{ k: 'full_name', l: 'Nama lengkap', req: 1 }, { k: 'student_number', l: 'Nomor induk (NIS)', req: 1 }, { k: 'gender', l: 'Jenis kelamin', t: 'select', req: 1, o: GENDER }, { k: 'class_id', l: 'Kelas', t: 'select', o: 'classes' }, { k: 'entry_academic_year_id', l: 'Tahun masuk', t: 'select', req: 1, o: 'years' }, { k: 'admission_type', l: 'Jenis masuk', t: 'select', req: 1, o: [['NEW', 'Siswa baru'], ['TRANSFER_IN', 'Pindahan']] }, { k: 'nisn', l: 'NISN' }, { k: 'nik', l: 'NIK' }, { k: 'birth_place', l: 'Tempat lahir' }, { k: 'birth_date', l: 'Tanggal lahir', t: 'date' }, { k: 'phone', l: 'Telepon' }, { k: 'previous_school', l: 'Sekolah asal' }, { k: 'address', l: 'Alamat', wide: 1 }],
    cols: [['Nama', (r) => html`<b>${r.full_name}</b>`], ['NIS', (r) => r.student_number], ['NISN', (r) => r.nisn || '—'], ['Kelas', (r, L) => L.classes[r.class_id] || '—']] },
  parents: { label: 'Wali murid', add: 'Tambah wali', trans: TOGGLE_I, search: 1,
    f: [{ k: 'full_name', l: 'Nama lengkap', req: 1 }, { k: 'phone', l: 'Telepon' }, { k: 'email', l: 'Email' }, { k: 'occupation', l: 'Pekerjaan' }, { k: 'address', l: 'Alamat', wide: 1 }],
    cols: [['Nama', (r) => html`<b>${r.full_name}</b>`], ['Telepon', (r) => r.phone || '—'], ['Pekerjaan', (r) => r.occupation || '—']] },
  parentStudents: { label: 'Relasi wali-siswa', add: 'Tambah relasi', trans: TOGGLE_I, need: ['parents', 'students'],
    f: [{ k: 'parent_id', l: 'Wali', t: 'select', req: 1, o: 'parents', imm: 1 }, { k: 'student_id', l: 'Siswa', t: 'select', req: 1, o: 'students', imm: 1 }, { k: 'relationship', l: 'Hubungan', t: 'select', req: 1, o: [['AYAH', 'Ayah'], ['IBU', 'Ibu'], ['WALI', 'Wali']] }, { k: 'is_primary_contact', l: 'Kontak utama', t: 'select', o: [['false', 'Bukan'], ['true', 'Ya']], bool: 1 }],
    cols: [['Siswa', (r, L) => L.students[r.student_id] || ''], ['Wali', (r, L) => L.parents[r.parent_id] || ''], ['Hubungan', (r) => r.relationship], ['Kontak utama', (r) => (r.is_primary_contact === true || r.is_primary_contact === 'TRUE' ? 'Ya' : '—')]] },
  teacherAssignments: { label: 'Penugasan guru', add: 'Tambah penugasan', trans: TOGGLE_I, need: ['teachers', 'classes', 'subjects'],
    f: [{ k: 'teacher_id', l: 'Guru', t: 'select', req: 1, o: 'teachers', imm: 1 }, { k: 'class_id', l: 'Kelas', t: 'select', req: 1, o: 'classes', imm: 1 }, { k: 'subject_id', l: 'Mapel', t: 'select', req: 1, o: 'subjects', imm: 1 }],
    cols: [['Kelas', (r, L) => L.classes[r.class_id] || ''], ['Mapel', (r, L) => L.subjects[r.subject_id] || ''], ['Guru', (r, L) => L.teachers[r.teacher_id] || '']] },
};
const TAB_ORDER = ['academicYears', 'semesters', 'classes', 'subjects', 'teachers', 'students', 'parents', 'parentStudents', 'teacherAssignments'];
const LOOKUP_SRC = { years: ['academicYears', 'academic_year_id', 'name'], teachers: ['teachers', 'teacher_id', 'full_name'], classes: ['classes', 'class_id', 'class_name'], subjects: ['subjects', 'subject_id', 'subject_name'], parents: ['parents', 'parent_id', 'full_name'], students: ['students', 'student_id', 'full_name'] };

const S = { tab: 'academicYears', q: '', status: '', page: 1, items: [], lookups: {}, lookupLists: {} };
async function ensureLookups(names) {
  await Promise.all((names || []).filter((n) => !S.lookups[n]).map(async (n) => {
    const [ent, idk, nm] = LOOKUP_SRC[n], res = await call(`master.${ent}.list`, {}); const map = {}, list = [];
    if (res.ok) res.data.items.forEach((x) => { map[x[idk]] = x[nm]; list.push(x); });
    S.lookups[n] = map; S.lookupLists[n] = list;
  }));
}
const invalidate = () => { S.lookups = {}; S.lookupLists = {}; };
const lookupArg = () => ({ years: S.lookups.years || {}, teachers: S.lookups.teachers || {}, classes: S.lookups.classes || {}, subjects: S.lookups.subjects || {}, parents: S.lookups.parents || {}, students: S.lookups.students || {} });

function optionsOf(f, cur) {
  if (Array.isArray(f.o)) return f.o;
  const [ent, idk, nm] = LOOKUP_SRC[f.o], list = S.lookupLists[f.o] || [];
  return list.filter((x) => String(x.status || 'ACTIVE') === 'ACTIVE' || x[idk] === cur).map((x) => [x[idk], x[nm]]);
}
function inputFor(f, id, val, editing) {
  const dis = editing && f.imm ? 'disabled' : '', v = val === undefined || val === null ? '' : String(val);
  if (f.t === 'select') { const ops = optionsOf(f, v); return html`<select class="select" id="${id}" ${dis}>${f.req && !editing ? html`<option value="">— pilih —</option>` : html`<option value="">—</option>`}${ops.map(([ov, ol]) => html`<option value="${ov}" ${String(ov) === v ? 'selected' : ''}>${ol}</option>`)}</select>`; }
  return html`<input class="input" id="${id}" type="${f.t === 'date' ? 'date' : f.t === 'number' ? 'number' : 'text'}" value="${v}" ${f.t === 'number' ? 'inputmode="numeric"' : ''} maxlength="200" placeholder="${f.ph || ''}" autocomplete="off" ${dis}>`;
}
function readForm(def, panel, editing, orig) {
  const out = {};
  def.f.forEach((f) => {
    if (editing && f.imm) return; const el = panel.querySelector('#mf-' + f.k); if (!el) return; let v = el.value.trim();
    if (editing) { const o = orig[f.k] === undefined || orig[f.k] === null ? '' : String(orig[f.k]); if (v === o) return; }
    else if (v === '') return;
    out[f.k] = f.num ? (v === '' ? '' : Number(v)) : f.bool ? v === 'true' : v;
  });
  return out;
}

function formModal(def, ent, item, reload) {
  const editing = !!item; let closeFn = null;
  openModal({
    title: editing ? `Ubah ${def.label.toLowerCase()}` : def.add, size: def.f.length > 6 ? 'lg' : undefined,
    body: html`<div class="form-grid form-grid--2">${def.f.map((f) => html`<div class="field ${f.wide ? 'span-2' : ''}"><label for="mf-${f.k}">${f.l}${f.req ? ' *' : ''}</label>${inputFor(f, 'mf-' + f.k, item ? item[f.k] : '', editing)}</div>`)}</div><p class="field__error" data-form-err role="alert" hidden></p>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary" data-submit>${editing ? 'Simpan perubahan' : 'Simpan'}</button>`,
    onOpen: (dlg, panel, close) => { closeFn = close; const f = panel.querySelector('input:not([disabled]),select:not([disabled])'); if (f) f.focus(); },
    onSubmit: (panel) => {
      const err = panel.querySelector('[data-form-err]'), btn = panel.querySelector('[data-submit]'), data = readForm(def, panel, editing, item || {});
      err.hidden = true;
      if (editing && !Object.keys(data).length) { err.textContent = 'Tidak ada perubahan.'; err.hidden = false; return false; }
      btn.disabled = true;
      call(`master.${ent}.${editing ? 'update' : 'create'}`, editing ? { id: item[idKey(ent)], ...data } : data).then((res) => {
        btn.disabled = false;
        if (!res.ok) { err.textContent = res.error || 'Gagal menyimpan.'; err.hidden = false; return; }
        toast(editing ? 'Perubahan disimpan.' : 'Data ditambahkan.', { tone: 'ok' }); invalidate(); closeFn && closeFn('ok'); reload();
      });
      return false;
    },
  });
}
const ID_KEY = { academicYears: 'academic_year_id', semesters: 'semester_id', classes: 'class_id', subjects: 'subject_id', teachers: 'teacher_id', students: 'student_id', parents: 'parent_id', parentStudents: 'link_id', teacherAssignments: 'teaching_assignment_id' };
const idKey = (ent) => ID_KEY[ent];

function statusModal(def, ent, item, to, reload) {
  let closeFn = null; const name = item.full_name || item.name || item.class_name || item.subject_name || '', stu = ent === 'students', yr = new Date().getFullYear();
  openModal({
    title: `${TRANSITION_LABEL[to] || to}${name ? ': ' + name : ''}`, description: ent === 'academicYears' || ent === 'semesters' ? 'Perubahan status tahun ajaran/semester bersifat satu arah.' : stu && to !== 'INACTIVE' ? 'Status ini final dan tidak dapat dikembalikan. Siswa akan dikeluarkan dari kelasnya.' : '',
    body: html`<div class="form-grid form-grid--2">${stu && to === 'ALUMNI' ? html`<div class="field"><label for="st-grad">Tahun lulus *</label><input class="input" id="st-grad" type="number" inputmode="numeric" value="${yr}" min="1990" max="${yr + 1}"></div>` : ''}
      ${stu && to === 'TRANSFERRED_OUT' ? html`<div class="field"><label for="st-dest">Sekolah tujuan</label><input class="input" id="st-dest" maxlength="120" autocomplete="off"></div>` : ''}
      ${stu ? html`<div class="field span-2"><label for="st-note">Catatan (opsional)</label><input class="input" id="st-note" maxlength="200" autocomplete="off"></div>` : html`<p class="span-2">Lanjutkan?</p>`}</div><p class="field__error" data-form-err role="alert" hidden></p>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary" data-submit>${TRANSITION_LABEL[to] || 'Ya'}</button>`,
    onOpen: (dlg, panel, close) => { closeFn = close; },
    onSubmit: (panel) => {
      const err = panel.querySelector('[data-form-err]'), btn = panel.querySelector('[data-submit]'), payload = { id: item[idKey(ent)], status: to }; err.hidden = true;
      if (stu) { const g = panel.querySelector('#st-grad'), d = panel.querySelector('#st-dest'), n = panel.querySelector('#st-note'); if (g) payload.graduation_year = g.value === '' ? '' : Number(g.value); if (d && d.value.trim()) payload.destination_school = d.value.trim(); if (n && n.value.trim()) payload.status_note = n.value.trim(); }
      btn.disabled = true;
      call(`master.${ent}.update`, payload).then((res) => { btn.disabled = false; if (!res.ok) { err.textContent = res.error || 'Gagal mengubah status.'; err.hidden = false; return; } invalidate(); closeFn && closeFn('ok'); toast('Status diperbarui.', { tone: 'ok' }); reload(); });
      return false;
    },
  });
}

function view(canWrite) {
  const def = ENTS[S.tab], L = lookupArg(), start = (S.page - 1) * PAGE, pages = Math.max(1, Math.ceil(S.items.length / PAGE)), shown = S.items.slice(start, start + PAGE);
  if (!S.items.length) return emptyState({ title: 'Belum ada data', text: canWrite ? `Klik "${def.add}" untuk menambah.` : '' });
  return html`${table({ caption: def.label, rows: shown, cols: [...def.cols.map(([label, render]) => ({ label, render: (r) => render(r, L) })), { label: 'Status', render: (r) => { const s = STATUS_LABEL[r.status] || [r.status, '']; return chip(s[0], s[1]); } },
    ...(canWrite ? [{ label: '', cls: 'col-act', render: (r) => html`<div class="row" style="gap:.35rem;flex-wrap:wrap"><button class="btn btn--sm" data-ms="edit" data-id="${r[idKey(S.tab)]}">Ubah</button>${(def.trans[r.status] || []).map((to) => html`<button class="btn btn--sm" data-ms="status" data-to="${to}" data-id="${r[idKey(S.tab)]}">${TRANSITION_LABEL[to] || to}</button>`)}</div>` }] : [])] })}
    <div class="row" style="justify-content:space-between;align-items:center;padding:.75rem 1rem"><span class="small muted">${S.items.length} data · halaman ${S.page} dari ${pages}</span>
    <span class="row" style="gap:.4rem"><button class="btn btn--sm" data-ms="prev" ${S.page <= 1 ? 'disabled' : ''}>Sebelumnya</button><button class="btn btn--sm" data-ms="next" ${S.page >= pages ? 'disabled' : ''}>Berikutnya</button></span></div>`;
}

export default {
  render(ctx) {
    const canWrite = WRITE_ROLES.includes(ctx.role);
    return html`${pageHead({ crumbs: crumbsFor('Master Data'), title: 'Master Data', subtitle: canWrite ? 'Kelola data induk madrasah.' : 'Data yang dapat Anda lihat sesuai peran.', actions: canWrite ? html`<button class="btn btn--primary" data-ms="add">${icon('plus', 18)} <span data-add-label>${ENTS[S.tab].add}</span></button>` : '' })}
    <div class="stack"><div class="tabs" role="tablist" aria-label="Jenis data">${TAB_ORDER.map((k) => html`<button class="tab ${k === S.tab ? 'is-active' : ''}" role="tab" aria-selected="${k === S.tab}" data-ms="tab" data-k="${k}">${ENTS[k].label}</button>`)}</div>
    <section class="card card--pad" data-anim><div class="form-grid form-grid--2"><div class="field" data-search-wrap><label for="ms-q">Cari</label><input class="input" id="ms-q" type="search" maxlength="40" autocomplete="off"></div>
      <div class="field"><label for="ms-st">Status</label><select class="select" id="ms-st"><option value="">Semua</option></select></div></div></section>
    <section class="card" data-anim><div class="card__head"><h2 class="card__title" data-title>${ENTS[S.tab].label}</h2></div><div class="card__body card__body--flush" data-region="ms"></div></section></div>`;
  },
  async mount(root, ctx) {
    const canWrite = WRITE_ROLES.includes(ctx.role), region = root.querySelector('[data-region="ms"]'), $q = root.querySelector('#ms-q'), $st = root.querySelector('#ms-st');
    const syncChrome = () => {
      const def = ENTS[S.tab]; root.querySelectorAll('[data-ms="tab"]').forEach((b) => { const on = b.dataset.k === S.tab; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); });
      const lab = root.querySelector('[data-add-label]'); if (lab) lab.textContent = def.add; root.querySelector('[data-title]').textContent = def.label;
      root.querySelector('[data-search-wrap]').hidden = !def.search; const st = [...new Set([...(Object.keys(def.trans)), ...Object.values(def.trans).flat()])];
      $st.innerHTML = ''; [['', 'Semua'], ...st.map((x) => [x, (STATUS_LABEL[x] || [x])[0]])].forEach(([v, l]) => { const o = document.createElement('option'); o.value = v; o.textContent = l; $st.appendChild(o); }); $st.value = S.status; $q.value = S.q;
    };
    const reload = () => ctx.load(region, async () => {
      const def = ENTS[S.tab]; await ensureLookups(def.need);
      const payload = {}; if (S.status) payload.status = S.status; if (S.q && def.search) payload.q = S.q;
      const res = await call(`master.${S.tab}.list`, payload); if (!res.ok) throw Object.assign(new Error(res.error || 'Gagal memuat data.'), { code: res.code });
      S.items = res.data.items; const pages = Math.max(1, Math.ceil(S.items.length / PAGE)); if (S.page > pages) S.page = pages; return view(canWrite);
    });
    syncChrome(); await reload();
    let tm = null; $q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => { S.q = $q.value.trim(); S.page = 1; reload(); }, 350); });
    $st.addEventListener('change', () => { S.status = $st.value; S.page = 1; reload(); });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ms]'); if (!b) return; const k = b.dataset.ms, def = ENTS[S.tab], item = S.items.find((x) => String(x[idKey(S.tab)]) === b.dataset.id);
      if (k === 'tab') { S.tab = b.dataset.k; S.q = ''; S.status = ''; S.page = 1; syncChrome(); await reload(); }
      else if (k === 'prev') { S.page = Math.max(1, S.page - 1); await reload(); } else if (k === 'next') { S.page += 1; await reload(); }
      else if (k === 'add' && canWrite) { await ensureLookups(def.need); formModal(def, S.tab, null, reload); }
      else if (k === 'edit' && item && canWrite) { await ensureLookups(def.need); formModal(def, S.tab, item, reload); }
      else if (k === 'status' && item && canWrite) statusModal(def, S.tab, item, b.dataset.to, reload);
    }, { signal: ctx.signal });
  },
};
