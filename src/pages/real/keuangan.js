/** Keuangan (mode API). Staf pusat: ringkasan, tagihan (per siswa/per kelas), pembayaran, kuitansi, jenis pembayaran, WhatsApp bendahara. Wali: tagihan anak (baca saja). Hak akses dan validasi ditegakkan backend. */
import { html, setHTML } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, table, chip, alertBox, field, emptyState } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { openModal } from '../../components/modal.js';
import { toast } from '../../components/toast.js';
import { can } from '../../permission/access.js';
import { rupiah, isoDate } from '../../utils/format.js';
import { crumbsFor } from '../shared.js';
import { formModal } from './akun.js';

const LIMIT = 20, MAX_PROOF = 5 * 1024 * 1024;
const PERIOD = { ONCE: 'Sekali', MONTHLY: 'Bulanan', SEMESTER: 'Per semester', YEARLY: 'Tahunan' };
const METHOD = { TUNAI: 'Tunai', TRANSFER: 'Transfer', LAINNYA: 'Lainnya' };
const STATUS = { UNPAID: ['Belum bayar', 'info'], PARTIAL: ['Sebagian', 'warn'], PAID: ['Lunas', 'ok'], CANCELLED: ['Dibatalkan', ''] };
const S = { status: '', classId: '', page: 1, items: [], classes: [], students: [] };

const badge = (b) => (b.balance > 0 && b.dueDate < isoDate(new Date()) ? chip('Terlambat', 'bad') : chip(...(STATUS[b.status] || [b.status, ''])));
const val = (p, id) => p.querySelector('#' + id).value.trim();
const amountOf = (s) => (/^\d+$/.test(s.replace(/\./g, '')) ? Number(s.replace(/\./g, '')) : s); // titik ribuan dibuang; selain itu biar backend menolak
const input = (id, label, attrs = {}, hint) => field({ id, label, hint, children: html`<input class="input" id="${id}" type="${attrs.type || 'text'}" value="${attrs.value ?? ''}" inputmode="${attrs.inputmode || 'text'}" maxlength="${attrs.max || 200}" autocomplete="off">` });
const select = (id, label, opts, cur = '') => field({ id, label, children: html`<select class="select" id="${id}">${opts.map(([v, l]) => html`<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`)}</select>` });
const grid = (...c) => html`<div class="form-grid form-grid--2">${c}</div>`;
const ok = (res, msg) => { if (res.ok) toast(msg, { tone: 'ok' }); return res; };

/** Modal baca-saja. Tombol ber-data-k menutup modal lalu memanggil handler (mencegah modal bertumpuk). */
export function sheet(title, body, handlers = {}) {
  openModal({
    title, body, wide: true, footer: html`<button type="button" class="btn" data-close>Tutup</button>`,
    onOpen: (dlg, panel, close) => panel.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      await close(); handlers[b.dataset.k](b.dataset.id);
    }),
  });
}

async function fail(res) { toast(res.error || 'Gagal memuat.', { tone: 'bad' }); }

const IMG = /^image\/(jpeg|png|webp)$/;
/** Foto besar diperkecil (sisi terpanjang 1600px, JPEG) sebelum diunggah; bila gagal, berkas asli dipakai dan server yang menilai. */
async function shrink(file) {
  if (!IMG.test(file.type) || file.size <= 600 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
export const tooBig = (file, max) => !IMG.test(file.type) && file.size > max;

export const fileToProof = async (original) => {
  const file = await shrink(original);
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve({ mimeType: file.type, fileName: file.name, dataBase64: String(r.result).split(',')[1] });
    r.onerror = () => reject(new Error('Berkas tidak dapat dibaca.'));
    r.readAsDataURL(file);
  });
};

function payForm(bill, done) {
  const today = isoDate(new Date());
  formModal({
    title: 'Catat pembayaran', description: `${bill.studentName} · ${bill.description} · sisa ${rupiah(bill.balance)}`, submitLabel: 'Simpan pembayaran',
    body: grid(input('py-amt', 'Jumlah (Rp)', { value: bill.balance, inputmode: 'numeric' }), input('py-date', 'Tanggal bayar', { type: 'date', value: today }),
      select('py-method', 'Metode', Object.entries(METHOD)), input('py-ref', 'Nomor referensi (opsional)', { max: 60 }), input('py-note', 'Catatan (opsional)'),
      field({ id: 'py-file', label: 'Bukti bayar (opsional)', hint: 'JPG, PNG, atau PDF, maksimal 5 MB.', children: html`<input class="input" id="py-file" type="file" accept="image/jpeg,image/png,application/pdf">` })),
    run: async (p) => {
      const payload = { billId: bill.billId, amount: amountOf(val(p, 'py-amt')), paymentDate: val(p, 'py-date'), method: val(p, 'py-method') };
      if (val(p, 'py-ref')) payload.referenceNumber = val(p, 'py-ref');
      if (val(p, 'py-note')) payload.notes = val(p, 'py-note');
      const file = p.querySelector('#py-file').files[0];
      if (file) { if (tooBig(file, MAX_PROOF)) return { error: 'Ukuran bukti melebihi 5 MB.' }; payload.proof = await fileToProof(file); }
      return ok(await call('payment.record', payload), 'Pembayaran dicatat.');
    },
    onDone: done,
  });
}

function reasonForm(title, description, action, id, msg, done) {
  formModal({ title, description, submitLabel: title, body: input('rs', 'Alasan (wajib)'), run: async (p) => ok(await call(action, { id, reason: val(p, 'rs') }), msg), onDone: done });
}

async function showReceipt(id) {
  const res = await call('finance.receipt', { id }); if (!res.ok) return fail(res);
  const x = res.data.receipt;
  const rows = [['Nomor kuitansi', x.receiptNumber], ['Nama siswa', x.studentName], ['NIS', x.studentNumber], ['Tagihan', `${x.billNumber} · ${x.description}`], ['Tanggal bayar', x.paymentDate], ['Metode', METHOD[x.method] || x.method], ['Dibayar', rupiah(x.amountPaid)], ['Total tagihan', rupiah(x.billAmount)], ['Sisa', rupiah(x.balance)]];
  sheet('Kuitansi', html`<dl class="dl">${rows.map(([k, v]) => html`<dt>${k}</dt><dd>${v}</dd>`)}</dl>`);
}

async function showProof(id) {
  const res = await call('payment.proof.get', { id }); if (!res.ok) return fail(res);
  const f = res.data; if (!f.hasProof) return toast('Bukti tidak tersedia.', { tone: 'warn' });
  const src = `data:${f.mimeType};base64,${f.dataBase64}`;
  sheet('Bukti bayar', f.mimeType.startsWith('image/') ? html`<img src="${src}" alt="Bukti pembayaran" style="max-width:100%">` : html`<p><a class="btn" href="${src}" download="bukti-pembayaran.pdf">Unduh PDF</a></p>`);
}

async function openBill(id, manage, reload) {
  const res = await call('bill.get', { id }); if (!res.ok) return fail(res);
  const { bill: b, payments } = res.data;
  const back = () => { reload(); openBill(id, manage, reload); };
  const btn = (k, label, pid = '', cls = '') => html`<button type="button" class="btn btn--sm ${cls}" data-k="${k}" data-id="${pid}">${label}</button>`;
  sheet(`${b.studentName} · ${b.billNumber}`, html`<div class="stack">
    <dl class="dl"><dt>Tagihan</dt><dd>${b.description}${b.periodLabel ? ` (${b.periodLabel})` : ''}</dd><dt>Jatuh tempo</dt><dd>${b.dueDate}</dd><dt>Jumlah</dt><dd>${rupiah(b.amount)}</dd><dt>Dibayar</dt><dd>${rupiah(b.paid)}</dd><dt>Sisa</dt><dd><b>${rupiah(b.balance)}</b></dd><dt>Status</dt><dd>${badge(b)}</dd>${b.cancelReason ? html`<dt>Alasan batal</dt><dd>${b.cancelReason}</dd>` : ''}</dl>
    <div class="row" style="gap:.5rem;flex-wrap:wrap">${manage && b.balance > 0 ? btn('pay', 'Catat pembayaran', '', 'btn--primary') : ''}${b.balance > 0 ? btn('wa', manage ? 'Buka WhatsApp bendahara' : 'Tanya bendahara') : ''}${manage && b.status === 'UNPAID' ? btn('cancel', 'Batalkan tagihan') : ''}</div>
    ${table({ caption: 'Riwayat pembayaran', rows: payments, empty: html`<p class="muted small">Belum ada pembayaran.</p>`, cols: [
      { label: 'Kuitansi', render: (p) => html`<b>${p.receiptNumber}</b><div class="small muted">${p.paymentDate} · ${METHOD[p.method] || p.method}</div>` },
      { label: 'Jumlah', cls: 'col-num', render: (p) => rupiah(p.amountPaid) },
      { label: '', cls: 'col-act', render: (p) => html`<div class="row" style="gap:.35rem;flex-wrap:wrap">${p.status !== 'CONFIRMED' ? html`${chip('Dibatalkan', 'bad')} <span class="small muted">${p.voidReason || ''}</span>` : html`${btn('receipt', 'Kuitansi', p.paymentId)}${p.hasProof ? btn('proof', 'Bukti', p.paymentId) : ''}${manage ? btn('void', 'Batalkan', p.paymentId) : ''}`}</div>` },
    ] })}
    ${manage ? '' : alertBox('accent', 'info', 'WhatsApp hanya untuk bertanya. Status tagihan berubah setelah petugas mengonfirmasi pembayaran.')}</div>`, {
    pay: () => payForm(b, back),
    cancel: () => reasonForm('Batalkan tagihan', `${b.billNumber} · ${b.studentName}`, 'bill.cancel', id, 'Tagihan dibatalkan.', back),
    void: (pid) => reasonForm('Batalkan pembayaran', 'Sisa tagihan akan dihitung ulang. Pembayaran tidak dihapus.', 'payment.void', pid, 'Pembayaran dibatalkan.', back),
    receipt: showReceipt, proof: showProof,
    wa: async () => {
      const r = await call('finance.whatsappLink', { billId: id }); if (!r.ok) return fail(r);
      // Tautan diklik pengguna sendiri: window.open setelah menunggu server diblokir peramban.
      sheet('WhatsApp bendahara', html`<p>Status tagihan tidak berubah dengan mengirim pesan.</p><p><a class="btn btn--primary" href="${r.data.url}" target="_blank" rel="noopener">Buka WhatsApp</a></p>`);
    },
  });
}

async function billForm(bulk, done) {
  const [t, c, s] = await Promise.all([call('paytype.list'), call('master.classes.list'), bulk ? { ok: true, data: { items: [] } } : call('master.students.list')]);
  const bad = [t, c, s].find((r) => !r.ok); if (bad) return fail(bad);
  const types = t.data.items.filter((x) => x.status === 'ACTIVE'); if (!types.length) return toast('Buat jenis pembayaran dulu.', { tone: 'warn' });
  const who = bulk ? select('bl-class', 'Kelas', [['', '— pilih —'], ...c.data.items.filter((x) => x.status === 'ACTIVE').map((x) => [x.class_id, x.class_name])])
    : select('bl-student', 'Siswa', [['', '— pilih —'], ...s.data.items.filter((x) => x.status === 'ACTIVE').map((x) => [x.student_id, `${x.full_name} (${x.student_number})`])]);
  formModal({
    title: bulk ? 'Tagihan per kelas' : 'Tagihan satu siswa', description: bulk ? 'Siswa yang sudah punya tagihan sama (jenis dan periode) dilewati.' : '', submitLabel: 'Buat tagihan',
    body: grid(who, select('bl-type', 'Jenis pembayaran', types.map((x) => [x.paymentTypeId, x.defaultAmount ? `${x.name} · ${rupiah(x.defaultAmount)}` : x.name])),
      input('bl-amt', 'Nominal (Rp)', { inputmode: 'numeric' }, 'Kosongkan untuk memakai nominal bawaan.'), input('bl-due', 'Jatuh tempo', { type: 'date' }), input('bl-period', 'Label periode', { max: 40 }, 'Contoh: Januari 2027')),
    run: async (p) => {
      const target = val(p, bulk ? 'bl-class' : 'bl-student'); if (!target) return { error: bulk ? 'Pilih kelas.' : 'Pilih siswa.' };
      const payload = { [bulk ? 'classId' : 'studentId']: target, paymentTypeId: val(p, 'bl-type'), dueDate: val(p, 'bl-due'), periodLabel: val(p, 'bl-period') };
      if (val(p, 'bl-amt')) payload.amount = amountOf(val(p, 'bl-amt'));
      const res = await call(bulk ? 'bill.createBulk' : 'bill.create', payload);
      return ok(res, res.ok && bulk ? `${res.data.created} tagihan dibuat, ${res.data.skipped} dilewati.` : 'Tagihan dibuat.');
    },
    onDone: done,
  });
}

function typeForm(t, done) {
  formModal({
    title: t ? `Ubah ${t.name}` : 'Jenis pembayaran baru', submitLabel: 'Simpan',
    body: grid(t ? '' : input('ty-code', 'Kode', { max: 20 }, 'Contoh: SPP'), input('ty-name', 'Nama', { value: t?.name, max: 80 }), input('ty-amt', 'Nominal bawaan (opsional)', { value: t?.defaultAmount ?? '', inputmode: 'numeric' }),
      t ? select('ty-status', 'Status', [['ACTIVE', 'Aktif'], ['INACTIVE', 'Nonaktif']], t.status) : select('ty-period', 'Periode', Object.entries(PERIOD), 'MONTHLY')),
    run: async (p) => {
      const amt = val(p, 'ty-amt'), payload = { name: val(p, 'ty-name') };
      if (t) Object.assign(payload, { id: t.paymentTypeId, status: val(p, 'ty-status'), defaultAmount: amt ? amountOf(amt) : null });
      else { Object.assign(payload, { code: val(p, 'ty-code'), billingPeriod: val(p, 'ty-period') }); if (amt) payload.defaultAmount = amountOf(amt); }
      return ok(await call(t ? 'paytype.update' : 'paytype.create', payload), 'Jenis pembayaran disimpan.');
    },
    onDone: done,
  });
}

async function typeList() {
  const res = await call('paytype.list'); if (!res.ok) return fail(res);
  const items = res.data.items;
  sheet('Jenis pembayaran', html`<div class="stack"><div><button type="button" class="btn btn--primary btn--sm" data-k="add">${icon('plus', 16)} Tambah jenis</button></div>
    ${table({ caption: 'Jenis pembayaran', rows: items, cols: [
      { label: 'Nama', render: (t) => html`<b>${t.name}</b><div class="small muted">${t.code} · ${PERIOD[t.billingPeriod]}</div>` },
      { label: 'Nominal', cls: 'col-num', render: (t) => (t.defaultAmount ? rupiah(t.defaultAmount) : '—') },
      { label: 'Status', render: (t) => (t.status === 'ACTIVE' ? chip('Aktif', 'ok') : chip('Nonaktif', 'warn')) },
      { label: '', cls: 'col-act', render: (t) => html`<button type="button" class="btn btn--sm" data-k="edit" data-id="${t.paymentTypeId}">Ubah</button>` },
    ] })}</div>`, { add: () => typeForm(null, typeList), edit: (id) => typeForm(items.find((x) => x.paymentTypeId === id), typeList) });
}

async function waSettings() {
  const res = await call('finance.settings.get'); if (!res.ok) return fail(res);
  const cur = res.data.settings;
  formModal({
    title: 'WhatsApp bendahara', submitLabel: 'Simpan',
    body: html`<div class="stack">${input('wa-num', 'Nomor WhatsApp', { value: cur.whatsapp_number, inputmode: 'numeric', max: 20 }, 'Diawali kode negara tanpa tanda +, contoh 62812xxxxxxx.')}${input('wa-tpl', 'Templat pesan (opsional)', { value: cur.reminder_template, max: 500 }, 'Bisa memakai {nomor}, {deskripsi}, {nama}.')}</div>`,
    run: async (p) => {
      for (const [key, id] of [['whatsapp_number', 'wa-num'], ['reminder_template', 'wa-tpl']]) {
        if (val(p, id) === cur[key]) continue;
        const r = await call('finance.settings.set', { key, value: val(p, id) }); if (!r.ok) return r;
        cur[key] = val(p, id);
      }
      return ok({ ok: true }, 'Pengaturan disimpan.');
    },
  });
}

export default {
  render(ctx) {
    const manage = can.manageFinance(ctx.role), title = manage ? 'Keuangan' : 'Tagihan Anak';
    const act = (k, label, cls = '') => html`<button class="btn ${cls}" data-fin="${k}">${label}</button>`;
    return html`${pageHead({ crumbs: crumbsFor(title), title, subtitle: manage ? 'Tagihan dan pembayaran per siswa.' : 'Tagihan anak yang terhubung dengan akun Anda.',
      actions: manage ? html`${act('one', 'Tagihan siswa', 'btn--primary')}${act('bulk', 'Tagihan per kelas')}${act('types', 'Jenis pembayaran')}${act('wa', 'WhatsApp')}` : '' })}
      <div class="stack">${manage ? html`<div data-region="sum"></div>` : ''}
      <section class="card" data-anim><div class="card__body"><div class="form-grid form-grid--2">
        ${select('fin-status', 'Status', [['', 'Semua status'], ...Object.entries(STATUS).map(([k, v]) => [k, v[0]])], S.status)}
        ${manage ? field({ id: 'fin-class', label: 'Kelas', children: html`<select class="select" id="fin-class"><option value="">Semua kelas</option></select>` }) : ''}</div></div>
        <div class="card__body card__body--flush" data-region="bills"></div></section></div>`;
  },
  async mount(root, ctx) {
    const manage = can.manageFinance(ctx.role);
    Object.assign(S, { status: '', classId: '', page: 1, items: [] }); // tidak membawa filter/data antar sesi
    const summary = () => manage && ctx.load(root.querySelector('[data-region="sum"]'), async () => {
      const { totals: t } = await get('finance.summary');
      return html`<section class="card card--pad" data-anim><div class="grid grid--auto-sm">${[['Total ditagih', t.billed], ['Terkumpul', t.paid], ['Belum dibayar', t.outstanding], ['Lewat jatuh tempo', t.overdue]].map(([l, v]) => html`<div><div class="kpi__label">${l}</div><b class="num">${rupiah(v)}</b></div>`)}</div></section>`;
    });
    const list = () => ctx.load(root.querySelector('[data-region="bills"]'), async () => {
      const q = { limit: LIMIT, offset: (S.page - 1) * LIMIT };
      if (S.status) q.status = S.status;
      if (S.classId) q.classId = S.classId;
      const r = await get('bill.list', q); S.items = r.items;
      const pages = Math.max(1, Math.ceil(r.total / LIMIT));
      return html`${table({ caption: 'Daftar tagihan', rows: r.items, empty: emptyState({ icon: 'wallet', title: 'Tidak ada tagihan', text: 'Belum ada tagihan yang cocok.' }), cols: [
        { label: 'Siswa', render: (b) => html`<b>${b.studentName}</b><div class="small muted">${b.billNumber}</div>` },
        { label: 'Tagihan', render: (b) => `${b.description}${b.periodLabel ? ` (${b.periodLabel})` : ''}` },
        { label: 'Jatuh tempo', render: (b) => b.dueDate },
        { label: 'Sisa', cls: 'col-num', render: (b) => rupiah(b.balance) },
        { label: 'Status', render: badge },
        { label: '', cls: 'col-act', render: (b) => html`<button class="btn btn--sm" data-fin="open" data-id="${b.billId}">Rincian</button>` },
      ] })}${pages > 1 ? html`<div class="pager"><span>Halaman ${S.page} dari ${pages} (${r.total} tagihan)</span><div class="pager__btns"><button class="btn btn--sm" data-fin="prev" ${S.page <= 1 ? 'disabled' : ''}>Sebelumnya</button><button class="btn btn--sm" data-fin="next" ${S.page >= pages ? 'disabled' : ''}>Berikutnya</button></div></div>` : ''}`;
    });
    const reload = () => { summary(); list(); };

    root.querySelector('#fin-status').addEventListener('change', (e) => { S.status = e.target.value; S.page = 1; list(); });
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-fin]'); if (!b) return; const k = b.dataset.fin;
      if (k === 'open') openBill(b.dataset.id, manage, reload);
      else if (k === 'prev' || k === 'next') { S.page += k === 'next' ? 1 : -1; list(); }
      else if (k === 'one' || k === 'bulk') billForm(k === 'bulk', reload);
      else if (k === 'types') typeList();
      else if (k === 'wa') waSettings();
    }, { signal: ctx.signal });

    reload();
    if (manage) {
      const res = await call('master.classes.list'); const sel = root.querySelector('#fin-class');
      if (!res.ok || ctx.stale()) return;
      sel.insertAdjacentHTML('beforeend', String(html`${res.data.items.map((c) => html`<option value="${c.class_id}">${c.class_name}</option>`)}`));
      sel.addEventListener('change', () => { S.classId = sel.value; S.page = 1; list(); });
    }
  },
};
