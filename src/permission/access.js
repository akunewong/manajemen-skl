/**
 * Visibilitas MENU/HALAMAN per role — hanya untuk kenyamanan tampilan demo.
 * BUKAN kontrol keamanan. Pada tahap berikutnya otorisasi wajib divalidasi di backend
 * (BLUEPRINT 4, prinsip 1–2): role dan identitas berasal dari sesi server, bukan dari klien.
 */
import { PAGES } from '../config/app.js';

const OPERATIONAL = PAGES.filter((p) => !p.adminOnly).map((p) => p.id);

// Kepala Sekolah dan Operator memakai DAFTAR YANG SAMA (identik pada Tahap 1).
const STAFF_OPS = OPERATIONAL;

const ACCESS = Object.freeze({
  admin: [...OPERATIONAL, 'sistem'],
  kepsek: STAFF_OPS,
  operator: STAFF_OPS,
  guru: OPERATIONAL.filter((id) => id !== 'keuangan'),
  wali: OPERATIONAL,
  murid: OPERATIONAL.filter((id) => id !== 'keuangan'), // D-17: murid tidak melihat tagihan
});

export const canAccess = (role, pageId) => (ACCESS[role] || []).includes(pageId);
export const pagesFor = (role) => PAGES.filter((p) => canAccess(role, p.id));

/** Kemampuan tingkat-aksi untuk tampilan (demo). */
export const can = {
  manageMasterData: (r) => r === 'admin' || r === 'kepsek' || r === 'operator',
  recordAttendance: (r) => r === 'admin' || r === 'kepsek' || r === 'operator' || r === 'guru',
  approveLeave: (r) => r === 'admin' || r === 'kepsek' || r === 'operator',
  requestLeave: (r) => r === 'wali' || r === 'murid',
  createAssignment: (r) => r === 'admin' || r === 'kepsek' || r === 'operator' || r === 'guru',
  submitAssignment: (r) => r === 'murid',
  editGrades: (r) => r === 'admin' || r === 'kepsek' || r === 'operator' || r === 'guru',
  manageFinance: (r) => r === 'admin' || r === 'kepsek' || r === 'operator',
  publishContent: (r) => r === 'admin' || r === 'kepsek' || r === 'operator',
  uploadDocument: (r) => r === 'admin' || r === 'kepsek' || r === 'operator',
};
