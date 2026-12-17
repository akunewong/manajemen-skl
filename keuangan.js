import { html, raw, $, $$, debounce } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, table, pager, statusChip, chip, alertBox, emptyState } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { openMenu } from '../components/menu.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { rupiah, fmtDate } from '../utils/format.js';
import { crumbsFor } from './shared.js';

const S = { q: '', status: '', page: 1 };
let rowsCache = {};
const WA_NOTE = 'Tautan WhatsApp hanya membuka percakapan. Status tagihan TIDAK berubah; hanya konfirmasi pembayaran oleh petugas berwenang yang mengubahnya (aturan bisnis).';

function payModal(b) {
  openModal({
    title: 'Catat pembayaran (demo)', description: `${b.studentName} · ${b.title}`,
    body: html`<div class="form-grid form-grid--2"><div class="field"><label for="p-amt">Jumlah (Rp)</label><input class="input" id="p-amt" inputmode="numeric" value="${b.amount - b.paid}"></div>
      <div class="field"><label for="p-date">Tanggal bayar</label><input class="input" id="p-date" type="date"></div>
      <div class="field span-2"><label for="p-note">Catatan</label><input class="input" id="p-note"></div>
      <div class="span-2">${alertBox('', 'info', 'Pembayaran tidak dihapus; koreksi memakai status VOIDED dengan alasan dan audit (Tahap 7).')}</div></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Konfirmasi</button>`,
    onSubmit: () => { toast('Demo: pembayaran tidak disimpan.', { tone: 'ok' }); },
  });
}

async function loadBills(ctx, root) {
  const manage = can.manageFinance(ctx.role);
  await ctx.load($('[data-region="bills"]', root), async () => {
    const r = await get('bill.list', { q: S.q, status: S.status, page: S.page, pageSize: manage ? 8 : 20 });
    rowsCache = Object.fromEntries(r.items.map((b) => [b.id, b]));
    return html`${table({
      caption: 'Daftar tagihan', rows: r.items, empty: emptyState({ icon: 'wallet', title: 'Tidak ada tagihan', text: 'Tidak ada tagihan yang cocok.' }), cols: [
        ...(manage ? [{ label: 'Siswa', render: (b) => html`<div class="cell-person__name">${b.studentName}</div><div class="cell-person__sub">${b.className}</div>` }] : []),
        { label: 'Tagihan', key: 'title' },
        { label: 'Jatuh tempo', render: (b) => fmtDate(b.due, { day: 'numeric', month: 'short' }) },
        { label: 'Jumlah', cls: 'col-num', render: (b) => rupiah(b.amount) },
        { label: 'Dibayar', cls: 'col-num', render: (b) => rupiah(b.paid) },
        { label: 'Status', render: (b) => statusChip(b.status) },
        { label: '', cls: 'col-act', render: (b) => manage
          ? html`<button class="btn btn--sm" data-action="bill-menu" data-id="${b.id}" aria-haspopup="menu" aria-expanded="false">Aksi ${icon('chevronDown', 14)}</button>`
          : (b.status !== 'LUNAS' ? html`<button class="btn btn--sm" data-action="bill-wa">${icon('message', 16)} Tanya bendahara</button>` : '') },
      ],
    })}${r.total > r.pageSize ? pager(r, 'bill-page') : ''}`;
  });
}

export default {
  render(ctx) {
    const r = ctx.role; const manage = can.manageFinance(r);
    return html`${pageHead({ crumbs: crumbsFor(r === 'wali' ? 'Tagihan Anak' : 'Keuangan'), title: r === 'wali' ? 'Tagihan Anak' : 'Keuangan', subtitle: manage ? 'Tagihan SPP dan kegiatan, per siswa.' : 'Tagihan anak yang terhubung dengan akun Anda.' })}
      <div class="stack">${manage ? html`<div data-region="sum"></div>` : alertBox('accent', 'info', WA_NOTE)}
      <section class="card" data-anim>
        ${manage ? html`<div class="toolbar"><div class="search">${icon('search', 18)}<label class="sr-only" for="b-q">Cari siswa</label><input class="input" id="b-q" type="search" placeholder="Cari nama siswa…" value="${S.q}" autocomplete="off"></div>
          <select class="select" id="b-st" aria-label="Filter status"><option value="">Semua status</option>${['LUNAS', 'SEBAGIAN', 'BELUM', 'TERLAMBAT'].map((s) => html`<option value="${s}" ${S.status === s ? raw('selected') : ''}>${s[0] + s.slice(1).toLowerCase()}</option>`)}</select></div>` : ''}
        <div class="card__body--flush" data-region="bills"></div></section></div>`;
  },
  async mount(root, ctx) {
    const manage = can.manageFinance(ctx.role);
    if (manage) {
      $('#b-q', root).addEventListener('input', debounce((e) => { S.q = e.target.value; S.page = 1; loadBills(ctx, root); }, 250));
      $('#b-st', root).addEventListener('change', (e) => { S.status = e.target.value; S.page = 1; loadBills(ctx, root); });
      root._finCtx = ctx;
      ctx.load($('[data-region="sum"]', root), async () => {
        const s = await get('finance.summary');
        const p = Math.round((s.paid / s.total) * 100);
        return html`<section class="card card--pad stack" data-anim><div class="row row--between"><h2 class="card__title">SPP bulan berjalan</h2><span class="muted small">${s.count} tagihan</span></div>
          <div class="progress" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Terkumpul ${p}%"><span style="width:${p}%"></span></div>
          <div class="grid grid--auto-sm"><div><div class="kpi__label">Terkumpul</div><b class="num">${rupiah(s.paid)}</b></div><div><div class="kpi__label">Sisa</div><b class="num">${rupiah(s.outstanding)}</b></div>
            <div><div class="kpi__label">Lunas</div>${chip(`${s.lunas} siswa`, 'ok')}</div><div><div class="kpi__label">Belum / terlambat</div>${chip(`${s.belum + s.terlambat + s.sebagian} siswa`, 'warn')}</div></div></section>`;
      });
    }
    await loadBills(ctx, root);
  },
};

registerActions({
  'bill-page': (el) => { S.page = Number(el.dataset.page); const m = $('#main'); loadBills(m._finCtx, m); },
  'bill-wa': () => toast(WA_NOTE, { tone: 'info', duration: 7000 }),
  'bill-menu': (el) => {
    const b = rowsCache[el.dataset.id];
    openMenu(el, {
      title: b.studentName, label: `Aksi tagihan ${b.studentName}`, items: [
        { label: 'Catat pembayaran', icon: 'wallet', onSelect: () => payModal(b) },
        { label: 'Kirim pengingat WhatsApp', icon: 'message', sub: 'Tidak mengubah status', onSelect: () => toast(WA_NOTE, { tone: 'info', duration: 7000 }) },
        { label: 'Lihat profil siswa', icon: 'user', href: `#/profil/${b.studentId}` },
      ],
    });
  },
});
void $$;
