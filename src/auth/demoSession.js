/**
 * Sesi DEMO — pengganti sementara autentikasi.
 * PERINGATAN: ini hanya role switcher untuk melihat tampilan tiap role. Bukan login, bukan keamanan.
 * Autentikasi produksi dikerjakan di Tahap 3 setelah ADR-001 disetujui.
 */
import { ROLES } from '../config/app.js';
import { getJSON, setJSON } from '../utils/storage.js';
import { emit } from '../utils/events.js';

const KEY = 'sms.demo.role.v1';

// Persona demo per role (id merujuk ke PEOPLE di api/demo-data.js)
export const PERSONAS = Object.freeze({
  admin: 'u-admin',
  kepsek: 'u-kepsek',
  operator: 'u-operator',
  guru: 'u-guru-1',
  wali: 'u-wali-1',
  murid: 's-041',
});

let role = (() => {
  const r = getJSON(KEY, 'admin');
  return ROLES[r] ? r : 'admin';
})();

export const getRole = () => role;
export const getUserId = () => PERSONAS[role];

export function setRole(next) {
  if (!ROLES[next] || next === role) return;
  role = next;
  setJSON(KEY, role);
  emit('role:change', { role });
}
