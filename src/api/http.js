/**
 * Transport ke Web App Apps Script: POST text/plain (menghindari preflight CORS) dengan badan JSON {name, token, payload}.
 * Selalu mengembalikan { ok, data } atau { ok:false, error, code } — tidak pernah melempar. Kode lokal: NETWORK_ERROR (gagal/timeout).
 * Token TIDAK dibaca dari sini; pemanggil (client.js/session.js) yang menyediakannya.
 */
import { API_URL } from '../config/app.js';

export async function post(name, payload, token, opts = {}) {
  const { timeout = 60000, fetchImpl, url = API_URL } = opts;
  const f = fetchImpl || (typeof fetch === 'function' ? fetch : null);
  if (!f || !url) return { ok: false, error: 'Alamat server belum dikonfigurasi.', code: 'NETWORK_ERROR' };
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), timeout) : null;
  try {
    const res = await f(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ name, token: token || undefined, payload: payload || {} }), redirect: 'follow', signal: ctl ? ctl.signal : undefined });
    let json = null;
    try { json = await res.json(); } catch (_) { return { ok: false, error: 'Respons server tidak valid.', code: 'SERVER_ERROR' }; }
    if (json && typeof json === 'object' && typeof json.ok === 'boolean') return json;
    return { ok: false, error: 'Respons server tidak dikenal.', code: 'SERVER_ERROR' };
  } catch (e) {
    return { ok: false, error: e && e.name === 'AbortError' ? 'Waktu tunggu habis. Coba lagi.' : 'Tidak dapat terhubung ke server.', code: 'NETWORK_ERROR' };
  } finally { if (timer) clearTimeout(timer); }
}
