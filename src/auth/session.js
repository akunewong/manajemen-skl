/**
 * Sesi SUNGGUHAN (mode API). Token ada di sessionStorage (keputusan pemilik: hilang saat tab ditutup); idle/mutlak ditegakkan backend.
 * Role frontend diturunkan dari kode role backend; yang menentukan hak akses tetap backend (UI hanya menyembunyikan menu).
 * Peristiwa: 'session:change' (login/logout/kedaluwarsa), 'session:expired'.
 */
import { post } from '../api/http.js';
import { emit } from '../utils/events.js';

const KEY = 'sms.session.v1';
const PRIORITY = [['ADMIN', 'admin'], ['KEPALA_SEKOLAH', 'kepsek'], ['OPERATOR', 'operator'], ['GURU', 'guru'], ['WALI_MURID', 'wali'], ['MURID', 'murid']];
let state = null; // { token, user, roles, expiresAt, link }
let store = typeof sessionStorage !== 'undefined' ? sessionStorage : null;
export const _setStore = (s) => { store = s; }; // untuk uji

function save() { try { if (store) { if (state) store.setItem(KEY, JSON.stringify({ token: state.token })); else { store.removeItem(KEY); globalThis.sessionStorage?.removeItem('sms.dash'); } } } catch (_) { /* abaikan */ } }
function set(next) { state = next; save(); emit('session:change', { authenticated: !!state }); }

export const isAuthenticated = () => !!(state && state.token);
export const getToken = () => (state ? state.token : null);
export const getUser = () => (state ? state.user : null);
export const getUserId = () => (state && state.user ? state.user.userId : null);
export const getLink = () => (state ? state.link : null);
export const mustChangePassword = () => !!(state && state.user && state.user.mustChangePassword);
export function getRole() {
  const roles = (state && state.roles) || [];
  for (const [code, id] of PRIORITY) if (roles.includes(code)) return id;
  return 'murid'; // paling terbatas bila tak ada role
}

export async function login(username, password) {
  const res = await post('auth.login', { username, password });
  if (!res.ok) return res;
  const d = res.data || {};
  set({ token: d.token, user: d.user, roles: d.roles || [], expiresAt: d.expiresAt || null, link: null });
  const me = await refresh(); // muat role/permission/link terbaru
  return me.ok ? res : me;
}
/** Ambil ulang identitas dari server; bila sesi tak sah, bersihkan. */
export async function refresh() {
  if (!state) return { ok: false, error: 'Belum masuk.', code: 'UNAUTHENTICATED' };
  const res = await post('auth.me', {}, state.token);
  if (res.ok) { const d = res.data; state = { ...state, user: d.user, roles: d.roles || [], expiresAt: d.expiresAt || null, link: d.link || null }; emit('session:change', { authenticated: true }); }
  else if (res.code === 'UNAUTHENTICATED') expire();
  return res;
}
/** Pulihkan sesi dari sessionStorage (muat ulang halaman) dan validasi ke server. */
export async function restore() {
  let tok = null;
  try { tok = store ? (JSON.parse(store.getItem(KEY) || 'null') || {}).token : null; } catch (_) { tok = null; }
  if (!tok) return false;
  state = { token: tok, user: null, roles: [], expiresAt: null, link: null };
  const res = await refresh();
  return !!res.ok;
}
export async function logout() {
  const t = getToken(); set(null);
  if (t) await post('auth.logout', {}, t); // best-effort
}
export function expire() { if (!state) return; state = null; save(); emit('session:expired', {}); emit('session:change', { authenticated: false }); }
export async function changePassword(currentPassword, newPassword) {
  const res = await post('auth.changePassword', { currentPassword, newPassword }, getToken());
  if (res.code === 'UNAUTHENTICATED') expire(); else if (res.ok) await refresh();
  return res;
}
