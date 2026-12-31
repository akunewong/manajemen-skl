/** Konfigurasi aplikasi (Tahap 1: semua data demo; tidak ada URL backend). */

// Nama madrasah nantinya dibaca dari SCHOOL_SETTINGS.school_name (BLUEPRINT 1). Untuk demo ditetapkan di sini.
export const SCHOOL = Object.freeze({
  name: 'MA Bahrul Ulum',
  appName: 'Sistem Manajemen Sekolah',
  version: 'V1.0',
  academicYear: '2026/2027',
  semester: 'Ganjil',
});

/** DEMO bila build tanpa API_URL (data contoh, tanpa login). Build dengan --api=<URL Web App> untuk memakai backend sungguhan. */
export const API_URL = typeof __API_URL__ === 'undefined' ? '' : __API_URL__;
export const IS_DEMO = !API_URL;

export const ROLES = Object.freeze({
  admin:    { id: 'admin',    label: 'Admin',          hint: 'Operasional + akun, role, konfigurasi teknis' },
  kepsek:   { id: 'kepsek',   label: 'Kepala Sekolah', hint: 'Hak operasional identik dengan Operator' },
  operator: { id: 'operator', label: 'Operator',       hint: 'Hak operasional identik dengan Kepala Sekolah' },
  guru:     { id: 'guru',     label: 'Guru',           hint: 'Sesuai kelas & mapel yang ditugaskan' },
  wali:     { id: 'wali',     label: 'Wali Murid',     hint: 'Hanya anak yang terhubung' },
  murid:    { id: 'murid',    label: 'Murid',          hint: 'Hanya data milik sendiri' },
});
export const ROLE_ORDER = ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'];

/** Peran yang hak operasionalnya identik pada V1.0. */
export const isStaffOps = (role) => role === 'admin' || role === 'kepsek' || role === 'operator';

export const PAGES = Object.freeze([
  { id: 'dashboard',  label: 'Dashboard',        icon: 'home',          group: 'Utama' },
  { id: 'master-data', label: 'Master Data',     icon: 'database',      group: 'Akademik' },
  { id: 'absensi',    label: 'Absensi',          icon: 'clipboardCheck', group: 'Akademik' },
  { id: 'tugas',      label: 'Tugas',            icon: 'listChecks',    group: 'Akademik' },
  { id: 'nilai',      label: 'Nilai',            icon: 'chart',         group: 'Akademik' },
  { id: 'keuangan',   label: 'Keuangan',         icon: 'wallet',        group: 'Administrasi' },
  { id: 'dokumen',    label: 'Dokumen',          icon: 'fileText',      group: 'Administrasi' },
  { id: 'pengumuman', label: 'Pengumuman',       icon: 'megaphone',     group: 'Administrasi' },
  { id: 'agenda',     label: 'Agenda',           icon: 'calendar',      group: 'Administrasi' },
  { id: 'direktori',  label: 'Direktori',        icon: 'users',         group: 'Komunitas' },
  { id: 'profil',     label: 'Profil',           icon: 'user',          group: 'Komunitas' },
  { id: 'pengaturan', label: 'Pengaturan',       icon: 'settings',      group: 'Sistem' },
  { id: 'sistem',     label: 'Administrasi Sistem', icon: 'shield',     group: 'Sistem', adminOnly: true },
]);

/** Label menu yang menyesuaikan role (halaman yang sama, cakupan data berbeda). */
export const ROLE_LABELS = Object.freeze({
  'master-data': { wali: 'Data Anak', murid: 'Data Saya' },
  absensi: { wali: 'Absensi Anak', murid: 'Absensi Saya' },
  nilai: { wali: 'Nilai Anak' },
  keuangan: { wali: 'Tagihan Anak' },
});

export const labelFor = (pageId, role) =>
  ROLE_LABELS[pageId]?.[role] || PAGES.find((p) => p.id === pageId)?.label || pageId;
