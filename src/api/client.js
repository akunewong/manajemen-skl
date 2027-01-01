/**
 * API Client terpusat (BLUEPRINT 8) — satu-satunya pintu data bagi halaman.
 * Tahap 1: dialihkan ke penangan demo dengan latensi simulasi agar loading state dapat diuji.
 * Tahap 2+: ganti implementasi call() dengan fetch POST text/plain ke Web App Apps Script;
 * tanda tangan fungsi dan bentuk respons ({ok,data}|{ok:false,error,code}) tetap sama.
 */
import { handle } from './demoApi.js';
import { IS_DEMO } from '../config/app.js';
import { getRole, getUserId } from '../auth/identity.js';
import { getToken, expire } from '../auth/session.js';
import { post } from './http.js';

const LATENCY = { min: 160, max: 320 };
let forcedDelay = null; // untuk uji/galeri komponen

export const setForcedDelay = (ms) => { forcedDelay = ms; };

// Cache baca di memori (hilang saat halaman dimuat ulang). Data referensi 2 menit, lainnya 30 detik; permintaan kembar digabung.
// Setiap penulisan mengosongkan seluruh cache. Kunci memuat token, jadi pengguna berbeda tidak pernah berbagi data.
const READ = /\.(list|get|summary|pending)$/, FILE = /\.(file|attachment|proof|poster|photo)\./;
const REF = /^(master\.(classes|subjects|students|teachers|academicYears|semesters)|doccat|paytype)\./;
const cache = new Map();

async function send(name, payload) {
  // Mode API: identitas/role TIDAK dikirim; backend membacanya dari token sesi.
  // Baca: batas 30 dtk dan sekali coba ulang bila koneksi putus cepat. Tulis: TIDAK diulang (bisa tercatat ganda).
  const read = READ.test(name), started = Date.now(), opts = { timeout: read ? 30000 : 60000 };
  let res = await post(name, payload, getToken(), opts);
  if (read && res.code === 'NETWORK_ERROR' && Date.now() - started < 8000) res = await post(name, payload, getToken(), opts);
  console.debug(`[api] ${name} ${Date.now() - started}ms ${res.ok ? 'ok' : res.code}`);
  if (!res.ok && res.code === 'UNAUTHENTICATED') { cache.clear(); expire(); }
  return res;
}

export async function callReal(name, payload = {}) {
  if (!READ.test(name)) { cache.clear(); const res = await send(name, payload); cache.clear(); return res; }
  if (FILE.test(name)) return send(name, payload);
  const key = JSON.stringify([getToken(), name, payload]);
  let hit = cache.get(key);
  if (!hit || hit.until < Date.now()) {
    hit = { until: Date.now() + (REF.test(name) ? 120000 : 30000) };
    hit.res = send(name, payload).then((res) => { if (!res.ok && cache.get(key) === hit) cache.delete(key); return res; });
    cache.set(key, hit);
  }
  return structuredClone(await hit.res); // salinan: halaman boleh mengubah hasilnya
}

export function call(name, payload = {}) {
  if (!IS_DEMO) return callReal(name, payload);
  const delay = forcedDelay ?? LATENCY.min + Math.random() * (LATENCY.max - LATENCY.min);
  // DEMO: role/userId disisipkan di sini; backend sungguhan membacanya dari sesi, bukan dari klien.
  const body = { role: getRole(), userId: getUserId(), ...payload };
  return new Promise((resolve) => setTimeout(() => resolve(handle(name, body)), delay));
}

/** Versi yang melempar error bila gagal — memudahkan halaman. */
export async function get(name, payload) {
  const res = await call(name, payload);
  if (!res.ok) throw Object.assign(new Error(res.error), { code: res.code });
  return res.data;
}
