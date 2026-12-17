/**
 * DATA DEMO FIKTIF — seluruh nama, nomor, dan angka dibuat untuk demonstrasi.
 * Tidak ada data siswa/guru/wali nyata. Dihasilkan deterministik (seed tetap) agar konsisten antar halaman.
 * Tanggal agenda/pengumuman dibuat relatif terhadap hari ini supaya demo selalu terlihat aktual.
 */
import { addDays, startOfDay } from '../utils/format.js';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = rng(20261124);
const pick = (arr) => arr[Math.floor(R() * arr.length)];
const between = (a, b) => Math.round(a + R() * (b - a));
const pad = (n, l = 3) => String(n).padStart(l, '0');

export const TODAY = startOfDay();
const day = (offset) => addDays(TODAY, offset);

/* ---------------------------------------------------------------- Kelas & mapel */
export const CLASSES = [
  { id: 'c-x-ipa-1',   name: 'X IPA 1',   level: 'X',   track: 'IPA', homeroom: 'u-guru-4' },
  { id: 'c-x-ips-1',   name: 'X IPS 1',   level: 'X',   track: 'IPS', homeroom: 'u-guru-7' },
  { id: 'c-xi-ipa-1',  name: 'XI IPA 1',  level: 'XI',  track: 'IPA', homeroom: 'u-guru-1' },
  { id: 'c-xi-ips-1',  name: 'XI IPS 1',  level: 'XI',  track: 'IPS', homeroom: 'u-guru-5' },
  { id: 'c-xii-ipa-1', name: 'XII IPA 1', level: 'XII', track: 'IPA', homeroom: 'u-guru-2' },
  { id: 'c-xii-ips-1', name: 'XII IPS 1', level: 'XII', track: 'IPS', homeroom: 'u-guru-3' },
];
export const MY_CLASS = 'c-xi-ipa-1';

export const SUBJECTS = [
  { id: 'sb-qh',  name: "Al-Qur'an Hadis",  teacher: 'u-guru-6' },
  { id: 'sb-fqh', name: 'Fikih',            teacher: 'u-guru-2' },
  { id: 'sb-ar',  name: 'Bahasa Arab',      teacher: 'u-guru-3' },
  { id: 'sb-mat', name: 'Matematika',       teacher: 'u-guru-1' },
  { id: 'sb-fis', name: 'Fisika',           teacher: 'u-guru-4' },
  { id: 'sb-ing', name: 'Bahasa Inggris',   teacher: 'u-guru-5' },
  { id: 'sb-ind', name: 'Bahasa Indonesia', teacher: 'u-guru-8' },
];

/* ---------------------------------------------------------------- Orang */
const staff = [
  { id: 'u-admin',    name: 'Hendra Wirawan',            role: 'admin',    unit: 'Teknologi Informasi' },
  { id: 'u-kepsek',   name: 'H. Ahmad Syarifuddin, M.Pd.', role: 'kepsek',  unit: 'Kepala Madrasah' },
  { id: 'u-operator', name: 'Nurul Aini, S.Kom.',        role: 'operator', unit: 'Tata Usaha' },
];

const teacherRows = [
  ['Siti Maimunah, S.Pd.', 'Matematika'],
  ['Drs. Mukhlis Hadi', 'Fikih'],
  ['Laila Zahrotun, S.Pd.', 'Bahasa Arab'],
  ['Bagus Prasetyo, S.Si.', 'Fisika'],
  ['Rina Kartikasari, S.Pd.', 'Bahasa Inggris'],
  ['Habibi Rahmat, Lc.', "Al-Qur'an Hadis"],
  ['Anwar Sanusi, S.E.', 'Ekonomi'],
  ['Yuliana Putri, S.Pd.', 'Bahasa Indonesia'],
];
export const TEACHERS = teacherRows.map(([name, subject], i) => {
  const id = `u-guru-${i + 1}`;
  const hr = CLASSES.find((c) => c.homeroom === id);
  return { id, name, role: 'guru', subject, unit: `Guru ${subject}`, homeroomOf: hr?.id || null,
    classes: i === 0 ? ['c-x-ipa-1', 'c-xi-ipa-1', 'c-xii-ipa-1'] : [hr?.id || 'c-xi-ipa-1'] };
});

const M = ['Muhammad', 'Ahmad', 'Abdul', 'Bilal', 'Dimas', 'Farhan', 'Hafidz', 'Kamal', 'Lutfi', 'Naufal', 'Putra', 'Rizky', 'Yusuf', 'Zaki', 'Ilham', 'Rafi'];
const F = ['Aisyah', 'Alya', 'Citra', 'Eka', 'Gita', 'Indah', 'Jihan', 'Maya', 'Olivia', 'Qonita', 'Salsa', 'Tiara', 'Wulan', 'Nabila', 'Zahra', 'Amira'];
const L = ['Rahman', 'Hidayat', 'Pratama', 'Ramadhani', 'Mubarok', 'Wijaya', 'Maulana', 'Safitri', 'Anggraini', 'Permata', 'Azzahra', 'Fauzi', 'Akbar', 'Nurhaliza', 'Saputra', 'Lestari', 'Firdaus', 'Kurniawan', 'Hakim', 'Syahputra', 'Amelia', 'Hasanah', 'Utami', 'Setiawan'];

export const PERSONA_STUDENT = 's-041';
const used = new Set(['Muhammad Fadli Rahman']);
function uniqueName(gender) {
  for (let i = 0; i < 200; i++) {
    const n = `${pick(gender === 'L' ? M : F)} ${pick(L)}${R() < 0.35 ? ' ' + pick(L) : ''}`;
    if (!used.has(n)) { used.add(n); return n; }
  }
  return `Siswa ${used.size}`;
}

export const STUDENTS = [];
CLASSES.forEach((c, ci) => {
  for (let i = 0; i < 20; i++) {
    const n = ci * 20 + i + 1;
    const id = `s-${pad(n)}`;
    const gender = id === PERSONA_STUDENT ? 'L' : (R() < 0.5 ? 'L' : 'P');
    const name = id === PERSONA_STUDENT ? 'Muhammad Fadli Rahman' : uniqueName(gender);
    const y = c.level === 'X' ? 2026 : c.level === 'XI' ? 2025 : 2024;
    STUDENTS.push({
      id, nis: `${y}${pad(n, 4)}`, name, gender, classId: c.id, className: c.name, role: 'murid',
      status: id === 's-120' ? 'TRANSFERRED_OUT' : 'ACTIVE', unit: c.name,
      guardianId: id === PERSONA_STUDENT ? 'u-wali-1' : null,
    });
  }
});

const parentNames = ['Abdul Rahman', 'Khadijah Lestari', 'Ridwan Firdaus', 'Sulastri Hasanah', 'Yahya Setiawan', 'Nur Aini Utami'];
export const PARENTS = parentNames.map((name, i) => ({
  id: `u-wali-${i + 1}`, name: (i % 2 === 1 || i === 5 ? 'Ibu ' : 'Bapak ') + name, role: 'wali', unit: 'Wali Murid',
  children: i === 0 ? [PERSONA_STUDENT] : [STUDENTS[i * 7 + 2].id],
}));
PARENTS.forEach((p) => p.children.forEach((sid) => { const s = STUDENTS.find((x) => x.id === sid); if (s) s.guardianId = p.id; }));

export const PEOPLE = [...staff, ...TEACHERS, ...PARENTS, ...STUDENTS].map((p) => ({ ...p }));
export const personById = (id) => PEOPLE.find((p) => p.id === id);
export const studentById = (id) => STUDENTS.find((s) => s.id === id);
export const classById = (id) => CLASSES.find((c) => c.id === id);

/* ---------------------------------------------------------------- Profil: bio, prestasi, achievement */
export const BIOS = {
  'u-admin': 'Mengelola akun, hak akses, dan konfigurasi teknis sistem madrasah.',
  'u-kepsek': 'Memimpin madrasah dengan fokus pada mutu pembelajaran dan pembinaan karakter.',
  'u-operator': 'Mengurus administrasi, data siswa, dan layanan tata usaha.',
  'u-guru-1': 'Guru Matematika dan wali kelas XI IPA 1. Senang membimbing olimpiade sains.',
  'u-wali-1': 'Wali dari ananda Muhammad Fadli Rahman (XI IPA 1).',
  [PERSONA_STUDENT]: 'Siswa XI IPA 1. Suka robotik, sepak bola, dan tilawah.',
};

export const ACHIEVEMENTS = {
  [PERSONA_STUDENT]: [
    { id: 'a1', title: 'Juara 2 Olimpiade Matematika Tingkat Kabupaten', level: 'Kabupaten', year: 2026, verified: true },
    { id: 'a2', title: 'Finalis Lomba Tilawatil Qur\'an Antar-MA', level: 'Kota', year: 2025, verified: true },
    { id: 'a3', title: 'Peserta Kompetisi Robotik Pelajar', level: 'Provinsi', year: 2026, verified: false },
  ],
  'u-guru-1': [
    { id: 'a4', title: 'Guru Berprestasi Tingkat Kabupaten', level: 'Kabupaten', year: 2025, verified: true },
    { id: 'a5', title: 'Pembimbing Juara Olimpiade Matematika', level: 'Kabupaten', year: 2026, verified: true },
  ],
};
export const BADGES = {
  [PERSONA_STUDENT]: [
    { id: 'b1', label: 'Disiplin Hadir', desc: 'Kehadiran ≥ 95% selama 3 bulan', tone: 'success' },
    { id: 'b2', label: 'Juara Olimpiade', desc: 'Prestasi tingkat kabupaten', tone: 'accent' },
    { id: 'b3', label: 'Aktif Tilawah', desc: 'Program tahfidz harian', tone: 'info' },
  ],
};
export const POINTS = { [PERSONA_STUDENT]: 185 };

/* ---------------------------------------------------------------- Nilai (XI IPA 1) */
export const GRADE_COMPONENTS = [
  { key: 'tugas', label: 'Tugas', weight: 0.3 },
  { key: 'uh', label: 'Ulangan Harian', weight: 0.3 },
  { key: 'uts', label: 'UTS', weight: 0.4 },
];
export const finalScore = (g) => Math.round(GRADE_COMPONENTS.reduce((s, c) => s + (g[c.key] ?? 0) * c.weight, 0) * 10) / 10;

export const GRADES = {}; // GRADES[studentId][subjectId] = {tugas, uh, uts}
STUDENTS.filter((s) => s.classId === MY_CLASS).forEach((s) => {
  GRADES[s.id] = {};
  const base = between(70, 90);
  SUBJECTS.forEach((sb) => {
    const j = () => Math.max(55, Math.min(100, base + between(-12, 10)));
    GRADES[s.id][sb.id] = { tugas: j(), uh: j(), uts: j() };
  });
});
// Persona: nilai tetap agar konsisten
GRADES[PERSONA_STUDENT] = {
  'sb-qh': { tugas: 90, uh: 88, uts: 92 }, 'sb-fqh': { tugas: 85, uh: 82, uts: 86 }, 'sb-ar': { tugas: 80, uh: 84, uts: 83 },
  'sb-mat': { tugas: 94, uh: 91, uts: 95 }, 'sb-fis': { tugas: 88, uh: 86, uts: 90 }, 'sb-ing': { tugas: 82, uh: 79, uts: 84 },
  'sb-ind': { tugas: 87, uh: 85, uts: 88 },
};
export const KKM = 75;

/* ---------------------------------------------------------------- Keuangan */
export const PAYMENT_TYPES = [
  { id: 'pt-spp', name: 'SPP Bulanan', amount: 250000 },
  { id: 'pt-kgt', name: 'Kegiatan Maulid Nabi', amount: 75000 },
];
export const BILLS = [];
STUDENTS.forEach((s, i) => {
  const r = R();
  const due = new Date(TODAY.getFullYear(), TODAY.getMonth(), 10);
  const overdue = due < TODAY;
  let status = r < 0.68 ? 'LUNAS' : r < 0.8 ? 'SEBAGIAN' : 'BELUM';
  let paid = status === 'LUNAS' ? 250000 : status === 'SEBAGIAN' ? 100000 : 0;
  if (s.id === PERSONA_STUDENT) { status = 'LUNAS'; paid = 250000; }
  BILLS.push({ id: `b-${pad(i + 1)}-spp`, studentId: s.id, typeId: 'pt-spp', title: `SPP ${due.toLocaleString('id-ID', { month: 'long' })} ${due.getFullYear()}`, amount: 250000, paid, due, status: status === 'BELUM' && overdue ? 'TERLAMBAT' : status });
  if (R() < 0.4 || s.id === PERSONA_STUDENT) {
    const k = s.id === PERSONA_STUDENT ? 0 : R();
    const st = k < 0.5 ? 'LUNAS' : 'BELUM';
    BILLS.push({ id: `b-${pad(i + 1)}-kgt`, studentId: s.id, typeId: 'pt-kgt', title: 'Kegiatan Maulid Nabi', amount: 75000, paid: st === 'LUNAS' ? 75000 : 0, due: day(9), status: st });
  }
});

/* ---------------------------------------------------------------- Kehadiran (ringkasan sekolah) */
export const ATTENDANCE_WEEK = [
  { label: 'Sen', value: 96.2 }, { label: 'Sel', value: 95.1 }, { label: 'Rab', value: 94.4 }, { label: 'Kam', value: 97.0 }, { label: 'Jum', value: 91.8 },
];
export const ATTENDANCE_TREND = [
  { label: 'Jun', value: 94.1 }, { label: 'Jul', value: 95.3 }, { label: 'Ags', value: 93.8 },
  { label: 'Sep', value: 96.0 }, { label: 'Okt', value: 95.2 }, { label: 'Nov', value: 95.9 },
];
export const ATTENDANCE_BY_CLASS = CLASSES.map((c, i) => ({ label: c.name, value: [96.4, 94.2, 97.1, 93.5, 95.8, 92.9][i] }));
/** Status awal absensi hari ini untuk kelas demo. */
export const ATTENDANCE_TODAY = {};
STUDENTS.filter((s) => s.classId === MY_CLASS).forEach((s) => {
  const r = R();
  ATTENDANCE_TODAY[s.id] = r < 0.82 ? 'H' : r < 0.9 ? 'S' : r < 0.96 ? 'I' : 'A';
});
ATTENDANCE_TODAY[PERSONA_STUDENT] = 'H';

/** Rekap bulan berjalan untuk persona murid: map tanggal → status. */
export const PERSONA_ATTENDANCE = (() => {
  const out = {};
  const y = TODAY.getFullYear(), m = TODAY.getMonth();
  for (let d = 1; d <= TODAY.getDate(); d++) {
    const dt = new Date(y, m, d);
    if (dt.getDay() === 0 || dt.getDay() === 6) continue;
    out[d] = d === 5 ? 'S' : d === 12 ? 'I' : 'H';
  }
  return out;
})();

export const LEAVES = [
  { id: 'l-1', studentId: PERSONA_STUDENT, from: day(-12), to: day(-12), type: 'I', reason: 'Keperluan keluarga (acara pernikahan kerabat).', status: 'DISETUJUI', by: 'Nurul Aini, S.Kom.' },
  { id: 'l-2', studentId: 's-043', from: day(0), to: day(1), type: 'S', reason: 'Demam, dirawat di rumah sesuai anjuran dokter.', status: 'MENUNGGU', by: null },
  { id: 'l-3', studentId: 's-066', from: day(0), to: day(0), type: 'I', reason: 'Mengikuti seleksi lomba di luar kota.', status: 'MENUNGGU', by: null },
  { id: 'l-4', studentId: 's-012', from: day(-3), to: day(-2), type: 'S', reason: 'Sakit flu.', status: 'DISETUJUI', by: 'H. Ahmad Syarifuddin, M.Pd.' },
];

/* ---------------------------------------------------------------- Tugas */
export const ASSIGNMENTS = [
  { id: 't-1', title: 'Latihan Soal Turunan Fungsi Aljabar', subjectId: 'sb-mat', classId: MY_CLASS, due: day(2), total: 20, submitted: 11, desc: 'Kerjakan soal nomor 1–15 pada modul bab 4. Kumpulkan dalam bentuk foto/PDF.', mine: 'BELUM' },
  { id: 't-2', title: 'Laporan Praktikum Gerak Parabola', subjectId: 'sb-fis', classId: MY_CLASS, due: day(5), total: 20, submitted: 6, desc: 'Laporan kelompok maksimal 4 halaman, sertakan tabel data pengamatan.', mine: 'BELUM' },
  { id: 't-3', title: 'Ringkasan Bab Muamalah', subjectId: 'sb-fqh', classId: MY_CLASS, due: day(-1), total: 20, submitted: 19, desc: 'Ringkas materi jual beli dan riba dalam 1 halaman.', mine: 'DIKUMPULKAN' },
  { id: 't-4', title: 'Hafalan Surah Al-Mulk ayat 1–15', subjectId: 'sb-qh', classId: MY_CLASS, due: day(-6), total: 20, submitted: 20, desc: 'Setoran hafalan kepada guru pengampu.', mine: 'DINILAI', score: 90 },
  { id: 't-5', title: 'Esai Bahasa Inggris: My Future Career', subjectId: 'sb-ing', classId: MY_CLASS, due: day(7), total: 20, submitted: 3, desc: 'Minimal 250 kata. Perhatikan penggunaan tenses.', mine: 'BELUM' },
  { id: 't-6', title: 'Menyusun Teks Eksposisi', subjectId: 'sb-ind', classId: MY_CLASS, due: day(-9), total: 20, submitted: 20, desc: 'Teks eksposisi tentang literasi digital.', mine: 'DINILAI', score: 87 },
  { id: 't-7', title: 'Mufradat dan Tarkib Bab 3', subjectId: 'sb-ar', classId: MY_CLASS, due: day(3), total: 20, submitted: 8, desc: 'Latihan mufradat halaman 45–47.', mine: 'BELUM' },
];

/* ---------------------------------------------------------------- Dokumen, pengumuman, agenda */
export const DOCUMENTS = [
  { id: 'd-1', title: 'SK Pembagian Tugas Mengajar Semester Ganjil', category: 'SK', type: 'PDF', size: '412 KB', date: day(-70), roles: ['admin', 'kepsek', 'operator', 'guru'] },
  { id: 'd-2', title: 'Surat Edaran Pelaksanaan Penilaian Tengah Semester', category: 'Surat Edaran', type: 'PDF', size: '186 KB', date: day(-38), roles: ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'] },
  { id: 'd-3', title: 'Undangan Rapat Wali Murid Kelas XI', category: 'Undangan', type: 'PDF', size: '121 KB', date: day(-4), roles: ['admin', 'kepsek', 'operator', 'guru', 'wali'] },
  { id: 'd-4', title: 'Kalender Pendidikan 2026/2027', category: 'Akademik', type: 'PDF', size: '734 KB', date: day(-120), roles: ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'] },
  { id: 'd-5', title: 'Template Surat Keterangan Siswa Aktif', category: 'Template', type: 'DOCX', size: '38 KB', date: day(-90), roles: ['admin', 'kepsek', 'operator'] },
  { id: 'd-6', title: 'Tata Tertib Siswa', category: 'Akademik', type: 'PDF', size: '260 KB', date: day(-150), roles: ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'] },
  { id: 'd-7', title: 'Format Rencana Pelaksanaan Pembelajaran', category: 'Template', type: 'DOCX', size: '54 KB', date: day(-110), roles: ['admin', 'kepsek', 'operator', 'guru'] },
  { id: 'd-8', title: 'Surat Edaran Libur Hari Besar', category: 'Surat Edaran', type: 'PDF', size: '98 KB', date: day(-15), roles: ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'] },
  { id: 'd-9', title: 'SK Panitia Ujian Madrasah', category: 'SK', type: 'PDF', size: '301 KB', date: day(-22), roles: ['admin', 'kepsek', 'operator', 'guru'] },
];

export const ANNOUNCEMENTS = [
  { id: 'n-1', title: 'Penilaian Tengah Semester Dimulai Pekan Depan', body: 'PTS dilaksanakan sesuai jadwal terlampir. Siswa diwajibkan hadir 15 menit sebelum ujian dimulai dan membawa kartu ujian.', targets: ['guru', 'wali', 'murid'], author: 'Nurul Aini, S.Kom.', date: day(-1), pinned: true },
  { id: 'n-2', title: 'Pengumpulan Pembayaran SPP Bulan Ini', body: 'Mohon wali murid melunasi SPP sebelum tanggal jatuh tempo. Konfirmasi pembayaran dilakukan oleh petugas keuangan; tautan WhatsApp hanya untuk komunikasi.', targets: ['wali'], author: 'Nurul Aini, S.Kom.', date: day(-3), pinned: false },
  { id: 'n-3', title: 'Rapat Dewan Guru: Evaluasi Pembelajaran', body: 'Seluruh guru dimohon hadir di ruang rapat. Bahan evaluasi dibagikan melalui menu Dokumen.', targets: ['guru'], author: 'H. Ahmad Syarifuddin, M.Pd.', date: day(-2), pinned: false },
  { id: 'n-4', title: 'Pendaftaran Seleksi Olimpiade Sains Madrasah', body: 'Siswa kelas X–XII yang berminat mendaftar melalui wali kelas paling lambat akhir pekan ini.', targets: ['murid', 'wali', 'guru'], author: 'Siti Maimunah, S.Pd.', date: day(-5), pinned: false },
  { id: 'n-5', title: 'Pemeliharaan Sistem Terjadwal', body: 'Sistem tidak dapat diakses sebentar pada Minggu dini hari untuk pemeliharaan rutin.', targets: ['admin', 'kepsek', 'operator', 'guru', 'wali', 'murid'], author: 'Hendra Wirawan', date: day(-7), pinned: false },
];

export const EVENTS = [
  { id: 'e-1', title: 'Rapat Dewan Guru', offset: 1, time: '13.00', place: 'Ruang Rapat', cat: 'Rapat', roles: ['admin', 'kepsek', 'operator', 'guru'] },
  { id: 'e-2', title: 'Penilaian Tengah Semester — Hari 1', offset: 5, time: '07.30', place: 'Ruang kelas', cat: 'Ujian', roles: null },
  { id: 'e-3', title: 'Penilaian Tengah Semester — Hari 2', offset: 6, time: '07.30', place: 'Ruang kelas', cat: 'Ujian', roles: null },
  { id: 'e-4', title: 'Peringatan Maulid Nabi', offset: 9, time: '08.00', place: 'Aula madrasah', cat: 'Keagamaan', roles: null },
  { id: 'e-5', title: 'Rapat Wali Murid Kelas XI', offset: 12, time: '09.00', place: 'Aula madrasah', cat: 'Rapat', roles: ['admin', 'kepsek', 'operator', 'guru', 'wali'] },
  { id: 'e-6', title: 'Seleksi Olimpiade Sains', offset: 14, time: '08.00', place: 'Lab IPA', cat: 'Akademik', roles: null },
  { id: 'e-7', title: 'Pembagian Rapor Tengah Semester', offset: 19, time: '08.00', place: 'Ruang kelas', cat: 'Akademik', roles: null },
  { id: 'e-8', title: 'Libur Akhir Semester', offset: 27, time: 'Sepanjang hari', place: '—', cat: 'Libur', roles: null },
  { id: 'e-9', title: 'Pengajian Rutin Jumat', offset: ((5 - TODAY.getDay() + 7) % 7) || 7, time: '07.00', place: 'Masjid madrasah', cat: 'Keagamaan', roles: null },
];

export const ACTIVITIES = [
  { id: 'ac-1', who: 'Siti Maimunah, S.Pd.', what: 'menyimpan absensi XI IPA 1', when: '07.42' },
  { id: 'ac-2', who: 'Nurul Aini, S.Kom.', what: 'mengonfirmasi 6 pembayaran SPP', when: '08.15' },
  { id: 'ac-3', who: 'Bagus Prasetyo, S.Si.', what: 'membuat tugas “Laporan Praktikum Gerak Parabola”', when: 'Kemarin' },
  { id: 'ac-4', who: 'Nurul Aini, S.Kom.', what: 'menerbitkan pengumuman PTS', when: 'Kemarin' },
  { id: 'ac-5', who: 'Laila Zahrotun, S.Pd.', what: 'memperbarui nilai Bahasa Arab XII IPS 1', when: '2 hari lalu' },
];

export const ACCOUNTS = PEOPLE.filter((p) => ['admin', 'kepsek', 'operator', 'guru', 'wali'].includes(p.role)).slice(0, 14)
  .map((p, i) => ({ id: p.id, name: p.name, username: p.id.replace('u-', ''), role: p.role, status: i === 11 ? 'NONAKTIF' : 'AKTIF', last: i === 11 ? '—' : `${(i % 5) + 1} jam lalu` }));
