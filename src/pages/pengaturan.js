import { html, raw, $, $$ } from '../utils/dom.js';
import { pageHead, chip, alertBox, emptyState, table, skeletonPage, field } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { openMenu } from '../components/menu.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { THEMES, MODES, getCurrent, getSaved, isDirty, preview, save, revert } from '../theme/themes.js';
import { FONTS, loadAllForPreview, loadFont } from '../font/fonts.js';
import { on } from '../utils/events.js';
import { crumbsFor } from './shared.js';
import { animLibs } from '../animation/index.js';

const modeIcon = (m) => (m === 'dark' ? 'moon' : m === 'light' ? 'sun' : 'monitor');
const resolved = () => document.documentElement.getAttribute('data-mode');

function themeCard(t, cur) {
  return html`<button type="button" class="opt tpcard" role="radio" aria-checked="${cur.theme === t.id}" data-action="set-theme" data-v="${t.id}">
    <span class="tp" data-theme="${t.id}" data-mode="${resolved()}" aria-hidden="true"><span class="tp__side"><i></i><i></i><i></i></span><span class="tp__main"><b class="tp__bar"></b><span class="tp__card"><i></i><i></i></span><span class="tp__btn">Tombol</span></span></span>
    <span class="opt__t">${t.label}</span><span class="small muted">${t.desc}</span></button>`;
}

function appearance() {
  const cur = getCurrent();
  return html`<div class="stack">
    <section class="card card--pad stack" data-anim><div><h2 class="card__title">Tema visual</h2><p class="small muted">Pilih gaya permukaan. Warna dan bentuk berubah, tata letak tetap.</p></div>
      <div class="opts" role="radiogroup" aria-label="Tema visual" data-group="theme">${THEMES.map((t) => themeCard(t, cur))}</div></section>
    <section class="card card--pad stack" data-anim><div><h2 class="card__title">Mode warna</h2><p class="small muted">Sistem mengikuti pengaturan terang/gelap perangkat Anda.</p></div>
      <div class="segmented segmented--fill" role="radiogroup" aria-label="Mode warna" data-group="mode">${MODES.map((m) => html`<button type="button" class="segmented__btn" role="radio" aria-checked="${cur.mode === m.id}" data-action="set-mode" data-v="${m.id}">${icon(modeIcon(m.id), 16)} ${m.label}</button>`)}</div></section>
    <section class="card card--pad stack" data-anim><div><h2 class="card__title">Font</h2><p class="small muted">Dimuat saat dipilih; bila gagal, font sistem dipakai otomatis.</p></div>
      <div class="opts opts--fonts" role="radiogroup" aria-label="Font" data-group="font">${FONTS.map((f) => html`<button type="button" class="opt" role="radio" aria-checked="${cur.font === f.id}" data-action="set-font" data-v="${f.id}"><span class="opt__t" style="font-family:'${f.family}',var(--font-sans)">${f.label}</span><span style="font-family:'${f.family}',var(--font-sans)">Sistem Manajemen Sekolah 0123456789</span></button>`)}</div></section>
    <div class="savebar" data-savebar ${isDirty() ? '' : raw('hidden')} role="region" aria-label="Pratinjau tema"><span class="small"><b>Pratinjau aktif.</b> Perubahan belum disimpan.</span><div class="row"><button class="btn btn--sm" data-action="pref-cancel">Batalkan</button><button class="btn btn--primary btn--sm" data-action="pref-save">Simpan pilihan</button></div></div>
    <p class="small muted">Pilihan disimpan di perangkat ini (localStorage). Sinkronisasi per akun (USER_PREFERENCES) baru tersedia setelah autentikasi dibangun.</p>
  </div>`;
}

function gallery() {
  return html`<div class="stack">
    <section class="card card--pad stack" data-anim><h2 class="card__title">Notifikasi &amp; dialog</h2><div class="row">
      <button class="btn" data-action="g-toast" data-tone="ok">Toast sukses</button><button class="btn" data-action="g-toast" data-tone="info">Toast info</button><button class="btn" data-action="g-toast" data-tone="warn">Toast peringatan</button><button class="btn" data-action="g-toast" data-tone="bad">Toast galat</button>
      <button class="btn btn--primary" data-action="g-modal">Buka modal</button><button class="btn" data-action="g-menu" aria-haspopup="menu" aria-expanded="false">Dropdown ${icon('chevronDown', 16)}</button></div></section>
    <section class="card card--pad stack" data-anim><div class="row row--between"><h2 class="card__title">Loading &amp; empty state</h2><button class="btn btn--sm" data-action="g-load">${icon('refresh', 16)} Simulasi memuat</button></div><div data-gstate>${emptyState({ icon: 'inbox', title: 'Belum ada data', text: 'Contoh empty state: jelaskan apa yang terjadi dan langkah berikutnya.', action: html`<button class="btn btn--primary btn--sm">Tambah data</button>` })}</div></section>
    <section class="card card--pad stack" data-anim><h2 class="card__title">Form &amp; label status</h2><div class="form-grid form-grid--2">
      <div class="field"><label for="g1">Nama</label><input class="input" id="g1" placeholder="Contoh teks"></div><div class="field"><label for="g2">Pilihan</label><select class="select" id="g2"><option>Opsi A</option><option>Opsi B</option></select></div>
      <div class="field"><label for="g3">Tidak valid</label><input class="input" id="g3" aria-invalid="true" value="abc"><span class="field__error">Pesan galat contoh.</span></div><div class="field"><label for="g4">Catatan</label><textarea class="textarea" id="g4"></textarea></div></div>
      <div class="chips">${chip('Default')}${chip('Primer', 'primary')}${chip('Sukses', 'ok')}${chip('Peringatan', 'warn')}${chip('Bahaya', 'bad')}${chip('Info', 'info')}${chip('Aksen', 'accent')}</div></section>
  </div>`;
}

let tab = 'tampilan';
export default {
  render() {
    const l = animLibs();
    return html`${pageHead({ crumbs: crumbsFor('Pengaturan'), title: 'Pengaturan', subtitle: 'Tampilan aplikasi dan galeri komponen.' })}
      <div class="tabs" role="tablist"><button class="tab" role="tab" data-action="set-tab" data-tab="tampilan" aria-selected="${tab === 'tampilan'}">Tampilan</button><button class="tab" role="tab" data-action="set-tab" data-tab="galeri" aria-selected="${tab === 'galeri'}">Galeri komponen</button><button class="tab" role="tab" data-action="set-tab" data-tab="build" aria-selected="${tab === 'build'}">Info build</button></div>
      <div data-pane>${paneHtml(tab, l)}</div>`;
  },
  mount() { loadAllForPreview(); },
};

function paneHtml(t, l = animLibs()) {
  if (t === 'galeri') return gallery();
  if (t === 'build') return html`<section class="card card--pad stack"><h2 class="card__title">Info build</h2><dl class="dl"><dt>Waktu build</dt><dd>${typeof __BUILD_TIME__ !== 'undefined' ? __BUILD_TIME__ : '—'}</dd><dt>Pustaka asli</dt><dd>${l.real.join(', ') || '—'}</dd><dt>Memakai shim</dt><dd>${l.shimmed.join(', ') || '—'}</dd></dl>${l.shimmed.length ? alertBox('warn', 'alert', 'Build ini memakai shim untuk pustaka animasi yang belum terpasang. Jalankan npm install lalu npm run build:prod.') : ''}</section>`;
  return appearance();
}

function syncPrefsUI() {
  const cur = getCurrent();
  ['theme', 'mode', 'font'].forEach((g) => $$(`[data-group="${g}"] [role="radio"]`).forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === cur[g]))));
  $$('.tp').forEach((el) => el.setAttribute('data-mode', resolved()));
  const bar = $('[data-savebar]'); if (bar) bar.hidden = !isDirty();
}
on('prefs:preview', syncPrefsUI);
on('prefs:system-change', syncPrefsUI);
on('route:change', ({ id }) => { if (id !== 'pengaturan' && isDirty()) { revert(); toast('Pratinjau tema dibatalkan karena Anda meninggalkan halaman.', { tone: 'info' }); } });

registerActions({
  'set-theme': (el) => preview({ theme: el.dataset.v }),
  'set-mode': (el) => preview({ mode: el.dataset.v }),
  'set-font': (el) => { loadFont(el.dataset.v); preview({ font: el.dataset.v }); },
  'pref-save': () => { save(); syncPrefsUI(); toast('Pilihan tampilan disimpan di perangkat ini.', { tone: 'ok' }); },
  'pref-cancel': () => { revert(); syncPrefsUI(); toast('Pratinjau dibatalkan.', { tone: 'info' }); },
  'set-tab': (el) => {
    tab = el.dataset.tab;
    $$('[data-action="set-tab"]').forEach((b) => b.setAttribute('aria-selected', String(b === el)));
    $('[data-pane]').innerHTML = String(paneHtml(tab));
  },
  'g-toast': (el) => toast({ ok: 'Aksi berhasil dilakukan.', info: 'Informasi untuk Anda.', warn: 'Periksa kembali isian Anda.', bad: 'Terjadi kesalahan pada permintaan.' }[el.dataset.tone], { tone: el.dataset.tone }),
  'g-modal': () => openModal({ title: 'Contoh modal', description: 'Di layar kecil tampil sebagai bottom sheet.', body: html`<p>Isi modal dapat di-scroll sendiri tanpa menggeser halaman di belakangnya.</p>${Array.from({ length: 6 }, (_, i) => html`<p class="muted" style="margin-top:.75rem">Paragraf contoh ${i + 1} untuk menguji scroll internal modal.</p>`)}`, footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Oke</button>` }),
  'g-menu': (el) => openMenu(el, { title: 'Contoh menu', items: [{ label: 'Ubah', icon: 'edit', onSelect: () => toast('Ubah dipilih.') }, { label: 'Lihat', icon: 'eye', onSelect: () => toast('Lihat dipilih.') }, { sep: true }, { label: 'Hapus', icon: 'x', danger: true, onSelect: () => toast('Hapus dipilih (demo).', { tone: 'warn' }) }] }),
  'g-load': () => {
    const el = $('[data-gstate]'); el.innerHTML = String(skeletonPage());
    setTimeout(() => { el.innerHTML = String(emptyState({ icon: 'check', title: 'Selesai memuat', text: 'Loading state diganti konten atau empty state.' })); }, 1600);
  },
});
void field; void table;
