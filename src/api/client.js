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

export async function callReal(name, payload = {}) {
  // Mode API: identitas/role TIDAK dikirim; backend membacanya dari token sesi.
  const res = await post(name, payload, getToken());
  if (!res.ok && res.code === 'UNAUTHENTICATED') expire();
  return res;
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
