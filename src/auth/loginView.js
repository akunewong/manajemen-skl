/** Layar masuk (mode API): username + password; bila akun wajib ganti password, lanjut ke form ganti password. Teks dari server ditampilkan sebagai teks (di-escape). */
import { html, setHTML, $ } from '../utils/dom.js';
import { SCHOOL } from '../config/app.js';
import { call } from '../api/client.js';
import { login, changePassword, mustChangePassword } from './session.js';

function shell(root, inner) {
  setHTML(root, html`<main class="login" id="login-root"><section class="card card--pad login__card" aria-labelledby="login-title">
    <p class="login__school">${SCHOOL.name}</p><h1 class="login__title" id="login-title">${SCHOOL.appName}</h1>${inner}</section></main>`);
}
const err = (el, msg) => { el.textContent = msg || ''; el.hidden = !msg; };

export function showLogin(root, onDone) {
  shell(root, html`<form id="login-form" novalidate>
    <div class="field"><label for="lg-user">Username</label><input id="lg-user" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40"></div>
    <div class="field"><label for="lg-pass">Password</label><input id="lg-pass" name="password" type="password" autocomplete="current-password" required maxlength="128"></div>
    <p class="field__error" id="lg-err" role="alert" hidden></p>
    <button class="btn btn--primary login__btn" type="submit" id="lg-btn">Masuk</button>
    <button class="btn login__btn" type="button" id="lg-reg">Daftar (wali murid / murid)</button>
    <p class="field__hint">Masuk dapat memakan waktu beberapa detik.</p></form>`);
  $('#lg-reg', root).addEventListener('click', () => showRegister(root, onDone));
  const form = $('#login-form', root), e = $('#lg-err', root), btn = $('#lg-btn', root);
  $('#lg-user', root).focus();
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const u = $('#lg-user', root).value.trim(), p = $('#lg-pass', root).value;
    if (!u || !p) { err(e, 'Username dan password wajib diisi.'); return; }
    err(e, ''); btn.disabled = true; btn.textContent = 'Memeriksa…';
    const res = await login(u, p);
    btn.disabled = false; btn.textContent = 'Masuk';
    if (!res.ok) { err(e, res.code === 'INVALID_CREDENTIALS' ? 'Username atau password salah.' : (res.error || 'Gagal masuk.')); $('#lg-pass', root).value = ''; return; }
    if (mustChangePassword()) showChange(root, onDone); else onDone();
  });
}

export function showChange(root, onDone) {
  shell(root, html`<form id="chg-form" novalidate><p class="field__hint">Anda perlu mengganti password sebelum melanjutkan.</p>
    <div class="field"><label for="cp-old">Password saat ini</label><input id="cp-old" type="password" autocomplete="current-password" required maxlength="128"></div>
    <div class="field"><label for="cp-new">Password baru</label><input id="cp-new" type="password" autocomplete="new-password" required maxlength="128"></div>
    <div class="field"><label for="cp-new2">Ulangi password baru</label><input id="cp-new2" type="password" autocomplete="new-password" required maxlength="128"></div>
    <p class="field__error" id="cp-err" role="alert" hidden></p><button class="btn btn--primary login__btn" type="submit" id="cp-btn">Simpan password</button></form>`);
  const e = $('#cp-err', root), btn = $('#cp-btn', root);
  $('#chg-form', root).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const o = $('#cp-old', root).value, n = $('#cp-new', root).value, n2 = $('#cp-new2', root).value;
    if (!o || !n) { err(e, 'Semua kolom wajib diisi.'); return; }
    if (n !== n2) { err(e, 'Password baru dan pengulangannya tidak sama.'); return; }
    err(e, ''); btn.disabled = true;
    const res = await changePassword(o, n);
    btn.disabled = false;
    if (!res.ok) { err(e, res.error || 'Gagal mengganti password.'); return; }
    onDone();
  });
}

export function showRegister(root, onDone) {
  const f = (id, label, type = 'text', max = 128) => html`<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" maxlength="${max}" autocapitalize="none" autocomplete="off"></div>`;
  shell(root, html`<form id="reg-form" novalidate><div class="field"><label for="rg-role">Saya</label><select class="select" id="rg-role"><option value="WALI_MURID">Wali murid</option><option value="MURID">Murid</option></select></div>
    ${f('rg-name', 'Nama lengkap (sama persis dengan data madrasah)', 'text', 80)}${f('rg-user', 'Username', 'text', 30)}${f('rg-pass', 'Password', 'password')}${f('rg-pass2', 'Ulangi password', 'password')}
    <p class="field__error" id="rg-err" role="alert" hidden></p><button class="btn btn--primary login__btn" type="submit" id="rg-btn">Daftar</button><button class="btn login__btn" type="button" id="rg-back">Kembali</button></form>`);
  const e = $('#rg-err', root), btn = $('#rg-btn', root), v = (id) => $('#' + id, root).value;
  $('#rg-back', root).addEventListener('click', () => showLogin(root, onDone));
  $('#reg-form', root).addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (!v('rg-name').trim() || !v('rg-user').trim() || !v('rg-pass')) return err(e, 'Semua kolom wajib diisi.');
    if (v('rg-pass') !== v('rg-pass2')) return err(e, 'Password dan pengulangannya tidak sama.');
    err(e, ''); btn.disabled = true;
    const res = await call('auth.register', { role: v('rg-role'), fullName: v('rg-name').trim(), username: v('rg-user').trim().toLowerCase(), password: v('rg-pass') });
    btn.disabled = false;
    if (!res.ok) return err(e, res.error || 'Gagal mendaftar.');
    showLogin(root, onDone); $('#lg-user', root).value = res.data.username; err($('#lg-err', root), 'Akun dibuat. Silakan masuk.');
  });
}
