/** Pengumuman, Agenda, Dokumen (mode API). Staf pusat mengelola; role lain hanya membaca yang ditujukan untuknya (disaring backend). Teks selalu di-escape oleh html``. */
import { html } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, chip, field, emptyState } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { can } from '../../permission/access.js';
import { isoDate } from '../../utils/format.js';
import { crumbsFor } from '../shared.js';
import { formModal } from './akun.js';
import { sheet, fileToProof as fileToUpload, tooBig } from './keuangan.js';

const LIMIT = 20, MB = 1024 * 1024;
const ROLES = [['ADMIN', 'Admin'], ['KEPALA_SEKOLAH', 'Kepala Sekolah'], ['OPERATOR', 'Operator'], ['GURU', 'Guru'], ['WALI_MURID', 'Wali Murid'], ['MURID', 'Murid']];
const TYPES = [['SK', 'SK'], ['SURAT_EDARAN', 'Surat edaran'], ['SURAT_UNDANGAN', 'Surat undangan'], ['SURAT_KETERANGAN', 'Surat keterangan'], ['LAINNYA', 'Lainnya']];
const STATUS = { DRAFT: ['Draf', 'warn'], PUBLISHED: ['Terbit', 'ok'], FINAL: ['Final', 'ok'], CANCELLED: ['Dibatalkan', 'bad'], ARCHIVED: ['Diarsipkan', ''] };
const NEXT = { PUBLISHED: 'Terbitkan', FINAL: 'Finalkan', CANCELLED: 'Batalkan acara', ARCHIVED: 'Arsipkan' };

const val = (p, id) => p.querySelector('#' + id).value.trim();
const input = (id, label, value = '', type = 'text', max = 200) => field({ id, label, children: html`<input class="input" id="${id}" type="${type}" value="${value ?? ''}" maxlength="${max}" autocomplete="off">` });
const area = (id, label, value = '', max = 2000) => field({ id, label, children: html`<textarea class="input" id="${id}" rows="5" maxlength="${max}">${value ?? ''}</textarea>` });
const select = (id, label, opts, cur = '') => field({ id, label, children: html`<select class="select" id="${id}">${opts.map(([v, l]) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`)}</select>` });
const checks = (name, legend, opts, sel) => html`<fieldset class="field"><legend>${legend}</legend><div class="row" style="gap:.75rem;flex-wrap:wrap">${opts.map(([v, l]) => html`<label class="row" style="gap:.3rem"><input type="checkbox" name="${name}" value="${v}" ${sel.includes(v) ? 'checked' : ''}> ${l}</label>`)}</div></fieldset>`;
const picked = (p, name) => [...p.querySelectorAll(`input[name="${name}"]:checked`)].map((e) => e.value);
/** 'ALL' tidak boleh digabung: bila Semua dicentang, pilihan lain diabaikan. */
const audience = (p) => { const r = picked(p, 'roles'); return r.includes('ALL') ? ['ALL'] : r; };
const audienceField = (sel) => checks('roles', 'Ditujukan untuk', [['ALL', 'Semua'], ...ROLES], sel);
const fail = (res) => toast(res.error || 'Gagal memuat.', { tone: 'bad' });

export function openFile(title, mime, b64, name) {
  const url = URL.createObjectURL(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: mime }));
  sheet(title, html`<div class="stack">${mime.startsWith('image/') ? html`<img src="${url}" alt="${title}" style="max-width:100%">` : ''}<p><a class="btn btn--primary" href="${url}" download="${name}">Unduh berkas</a></p></div>`);
}

export function uploadForm({ title, hint, accept, maxMb, action, id, done }) {
  formModal({
    title, description: hint, submitLabel: 'Unggah',
    body: field({ id: 'up-f', label: 'Berkas', children: html`<input class="input" id="up-f" type="file" accept="${accept}">` }),
    run: async (p) => {
      const file = p.querySelector('#up-f').files[0]; if (!file) return { error: 'Pilih berkas dulu.' };
      if (tooBig(file, maxMb * MB)) return { error: `Ukuran berkas melebihi ${maxMb} MB.` };
      const res = await call(action, { id, ...(await fileToUpload(file)) }); if (res.ok) toast('Berkas diunggah.', { tone: 'ok' }); return res;
    },
    onDone: done,
  });
}

function confirmStatus(action, id, to, name, done) {
  formModal({
    title: NEXT[to], submitLabel: NEXT[to], description: 'Status ini tidak bisa dikembalikan.', body: html`<p>${NEXT[to]} <b>${name}</b>?</p>`,
    run: async () => { const res = await call(action, { id, status: to }); if (res.ok) toast('Status diperbarui.', { tone: 'ok' }); return res; }, onDone: done,
  });
}

function save(action, payload, id) {
  return call(id ? `${action}.update` : `${action}.create`, id ? { id, ...payload } : payload).then((res) => { if (res.ok) toast('Tersimpan.', { tone: 'ok' }); return res; });
}

async function announcementForm(it, done) {
  const res = await call('master.classes.list'); if (!res.ok) return fail(res);
  const classes = res.data.items.filter((c) => c.status === 'ACTIVE' || it?.targetClassIds.includes(c.class_id)).map((c) => [c.class_id, c.class_name]);
  formModal({
    title: it ? 'Ubah pengumuman' : 'Pengumuman baru', description: it ? '' : 'Disimpan sebagai draf. Terbitkan setelah diperiksa.', submitLabel: 'Simpan',
    body: html`<div class="stack">${input('f-title', 'Judul', it?.title, 'text', 150)}${area('f-content', 'Isi', it?.content, 5000)}
      <div class="form-grid form-grid--2">${input('f-pub', 'Tanggal tayang', it ? it.publicationDate : isoDate(new Date()), 'date')}${input('f-exp', 'Berakhir (opsional)', it?.expirationDate, 'date')}</div>
      ${audienceField(it ? it.targetRoles : ['ALL'])}${classes.length ? checks('cls', 'Batasi ke kelas (opsional)', classes, it?.targetClassIds || []) : ''}
      <label class="row" style="gap:.3rem"><input type="checkbox" id="f-pin" ${it?.isPinned ? 'checked' : ''}> Sematkan di atas</label></div>`,
    run: (p) => {
      const payload = { title: val(p, 'f-title'), content: val(p, 'f-content'), targetRoles: audience(p), targetClassIds: picked(p, 'cls'), publicationDate: val(p, 'f-pub'), isPinned: p.querySelector('#f-pin').checked };
      if (val(p, 'f-exp')) payload.expirationDate = val(p, 'f-exp'); else if (it) payload.expirationDate = null;
      return save('announcement', payload, it?.announcementId);
    },
    onDone: done,
  });
}

function eventForm(it, done) {
  formModal({
    title: it ? 'Ubah acara' : 'Acara baru', description: it ? '' : 'Disimpan sebagai draf. Terbitkan setelah diperiksa.', submitLabel: 'Simpan',
    body: html`<div class="stack">${input('f-title', 'Judul', it?.title, 'text', 150)}<div class="form-grid form-grid--2">${input('f-start', 'Mulai', it?.startDate, 'date')}${input('f-end', 'Selesai (opsional)', it?.endDate, 'date')}</div>
      ${input('f-loc', 'Lokasi (opsional)', it?.location, 'text', 100)}${area('f-desc', 'Keterangan (opsional)', it?.description)}${audienceField(it ? it.targetRoles : ['ALL'])}</div>`,
    run: (p) => {
      const payload = { title: val(p, 'f-title'), startDate: val(p, 'f-start'), location: val(p, 'f-loc'), description: val(p, 'f-desc'), targetRoles: audience(p) };
      if (val(p, 'f-end')) payload.endDate = val(p, 'f-end'); else if (it) payload.endDate = null;
      return save('event', payload, it?.eventId);
    },
    onDone: done,
  });
}

async function documentForm(it, done) {
  const res = await call('doccat.list'); if (!res.ok) return fail(res);
  const cats = res.data.items.filter((c) => c.status === 'ACTIVE'); if (!cats.length) return toast('Buat kategori dulu.', { tone: 'warn' });
  formModal({
    title: it ? 'Ubah dokumen' : 'Dokumen baru', description: it ? '' : 'Setelah disimpan, unggah berkasnya lalu finalkan.', submitLabel: 'Simpan',
    body: html`<div class="stack">${input('f-title', 'Judul', it?.title)}<div class="form-grid form-grid--2">${select('f-cat', 'Kategori', cats.map((c) => [c.categoryId, c.name]), it?.categoryId)}${select('f-type', 'Jenis', TYPES, it?.documentType || 'LAINNYA')}
      ${input('f-no', 'Nomor (opsional)', it?.documentNumber, 'text', 60)}${input('f-date', 'Tanggal terbit (opsional)', it?.issuedDate, 'date')}</div>${area('f-desc', 'Keterangan (opsional)', it?.description, 500)}${audienceField(it ? it.allowedRoles : ['ALL'])}</div>`,
    run: (p) => {
      const payload = { title: val(p, 'f-title'), categoryId: val(p, 'f-cat'), documentType: val(p, 'f-type'), documentNumber: val(p, 'f-no'), description: val(p, 'f-desc'), allowedRoles: audience(p) };
      if (val(p, 'f-date')) payload.issuedDate = val(p, 'f-date'); else if (it) payload.issuedDate = null;
      return save('document', payload, it?.documentId);
    },
    onDone: done,
  });
}

function categoryForm(done) {
  formModal({
    title: 'Kategori dokumen baru', submitLabel: 'Simpan', body: html`<div class="stack">${input('f-code', 'Kode (contoh: SK)', '', 'text', 20)}${input('f-name', 'Nama', '', 'text', 80)}</div>`,
    run: (p) => save('doccat', { code: val(p, 'f-code'), name: val(p, 'f-name') }), onDone: done,
  });
}

const poster = (ns) => ({
  upload: (id, done) => uploadForm({ title: 'Unggah poster', hint: 'JPG, PNG, atau WebP, maksimal 5 MB. Poster lama diganti.', accept: 'image/jpeg,image/png,image/webp', maxMb: 5, action: `${ns}.poster.upload`, id, done }),
  view: async (id) => { const r = await call(`${ns}.poster.get`, { id }); if (!r.ok) return fail(r); if (!r.data.hasPoster) return toast('Poster tidak tersedia.', { tone: 'warn' }); openFile('Poster', r.data.mimeType, r.data.dataBase64, 'poster.' + r.data.mimeType.split('/')[1]); },
});

const CFG = {
  pengumuman: {
    ns: 'announcement', title: 'Pengumuman', add: 'Buat pengumuman', key: 'announcementId', manage: can.publishContent, form: announcementForm, ...poster('announcement'), has: (it) => !!it.poster, fileLabel: ['Unggah poster', 'Lihat poster'],
    next: { DRAFT: ['PUBLISHED', 'ARCHIVED'], PUBLISHED: ['ARCHIVED'] },
    body: (it) => html`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${it.content}</p><p class="small muted">Tayang ${it.publicationDate}${it.expirationDate ? ` sampai ${it.expirationDate}` : ''}</p>`,
    tag: (it) => (it.isPinned ? chip('Disematkan', 'info') : ''),
  },
  agenda: {
    ns: 'event', title: 'Agenda', add: 'Tambah acara', key: 'eventId', manage: can.publishContent, form: eventForm, ...poster('event'), has: (it) => !!it.poster, fileLabel: ['Unggah poster', 'Lihat poster'],
    next: { DRAFT: ['PUBLISHED', 'ARCHIVED'], PUBLISHED: ['CANCELLED', 'ARCHIVED'], CANCELLED: ['ARCHIVED'] },
    body: (it) => html`<p><b>${it.startDate}${it.endDate && it.endDate !== it.startDate ? ` – ${it.endDate}` : ''}</b>${it.location ? ` · ${it.location}` : ''}</p>${it.description ? html`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${it.description}</p>` : ''}`,
    tag: () => '',
  },
  dokumen: {
    ns: 'document', title: 'Dokumen', add: 'Tambah dokumen', key: 'documentId', manage: can.uploadDocument, form: documentForm, has: (it) => !!it.file, fileLabel: ['Unggah berkas', 'Unduh'],
    upload: (id, done) => uploadForm({ title: 'Unggah berkas', hint: 'PDF, DOCX, atau XLSX, maksimal 10 MB. Berkas lama diganti.', accept: '.pdf,.docx,.xlsx', maxMb: 10, action: 'document.file.upload', id, done }),
    view: async (id) => { const r = await call('document.file.get', { id }); if (!r.ok) return fail(r); if (!r.data.hasFile) return toast('Berkas tidak tersedia.', { tone: 'warn' }); openFile(r.data.fileName, r.data.mimeType, r.data.dataBase64, r.data.fileName); },
    next: { DRAFT: ['FINAL', 'ARCHIVED'], FINAL: ['ARCHIVED'] },
    body: (it) => html`<p class="small muted">${(TYPES.find((t) => t[0] === it.documentType) || [])[1] || it.documentType}${it.documentNumber ? ` · ${it.documentNumber}` : ''}${it.issuedDate ? ` · ${it.issuedDate}` : ''}</p>${it.description ? html`<p>${it.description}</p>` : ''}${it.file ? html`<p class="small">${it.file.fileName}</p>` : html`<p class="small muted">Belum ada berkas.</p>`}`,
    tag: () => '',
  },
};

function page(id) {
  const c = CFG[id];
  return {
    render(ctx) {
      const manage = c.manage(ctx.role), doc = id === 'dokumen';
      return html`${pageHead({ crumbs: crumbsFor(c.title), title: c.title, actions: manage ? html`<button class="btn btn--primary" data-kt="add">${c.add}</button>${doc ? html`<button class="btn" data-kt="cat">Kategori baru</button>` : ''}` : '' })}
        <div class="stack">${doc ? html`<section class="card card--pad">${input('kt-q', 'Cari judul', '', 'search', 60)}</section>` : ''}<div class="stack" data-region="list"></div></div>`;
    },
    async mount(root, ctx) {
      const manage = c.manage(ctx.role);
      let items = [], pageNo = 1, q = '', timer = null;
      const list = () => ctx.load(root.querySelector('[data-region="list"]'), async () => {
        const payload = { limit: LIMIT, offset: (pageNo - 1) * LIMIT }; if (q) payload.q = q;
        const r = await get(`${c.ns}.list`, payload); items = r.items;
        const pages = Math.max(1, Math.ceil(r.total / LIMIT));
        const btn = (k, label, itemId, extra = '') => html`<button class="btn btn--sm" data-kt="${k}" data-id="${itemId}" data-to="${extra}">${label}</button>`;
        return html`${items.length ? items.map((it) => { const key = it[c.key], st = STATUS[it.status] || [it.status, '']; return html`<article class="card card--pad" data-item="${key}">
          <div class="row row--between" style="flex-wrap:wrap;gap:.5rem"><h2 class="card__title" style="overflow-wrap:anywhere">${it.title}</h2><div class="row" style="gap:.35rem">${c.tag(it)}${manage || it.status !== 'PUBLISHED' ? chip(st[0], st[1]) : ''}</div></div>
          ${c.body(it)}<div class="row" style="gap:.35rem;flex-wrap:wrap">${c.has(it) ? btn('view', c.fileLabel[1], key) : ''}${manage && it.status !== 'ARCHIVED' ? html`${btn('edit', 'Ubah', key)}${btn('upload', c.fileLabel[0], key)}${(c.next[it.status] || []).map((to) => btn('status', NEXT[to], key, to))}` : ''}</div></article>`; })
          : emptyState({ icon: 'inbox', title: `Belum ada ${c.title.toLowerCase()}`, text: '' })}
          ${pages > 1 ? html`<div class="pager"><span>Halaman ${pageNo} dari ${pages}</span><div class="pager__btns"><button class="btn btn--sm" data-kt="prev" ${pageNo <= 1 ? 'disabled' : ''}>Sebelumnya</button><button class="btn btn--sm" data-kt="next" ${pageNo >= pages ? 'disabled' : ''}>Berikutnya</button></div></div>` : ''}`;
      });
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-kt]'); if (!b) return;
        const k = b.dataset.kt, it = items.find((x) => x[c.key] === b.dataset.id);
        if (k === 'add') c.form(null, list); else if (k === 'cat') categoryForm();
        else if (k === 'prev' || k === 'next') { pageNo += k === 'next' ? 1 : -1; list(); }
        else if (!it) return; else if (k === 'edit') c.form(it, list); else if (k === 'upload') c.upload(it[c.key], list); else if (k === 'view') c.view(it[c.key]);
        else if (k === 'status') confirmStatus(`${c.ns}.setStatus`, it[c.key], b.dataset.to, it.title, list);
      }, { signal: ctx.signal });
      root.querySelector('#kt-q')?.addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { q = e.target.value.trim(); pageNo = 1; list(); }, 350); });
      await list();
    },
  };
}

export const pengumuman = page('pengumuman'), agenda = page('agenda'), dokumen = page('dokumen');
