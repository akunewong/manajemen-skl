/**
 * Penangan API DEMO (menggantikan backend Google Apps Script pada Tahap 1).
 * Kontrak pemanggilan meniru API_DOCUMENTATION: call(name, payload) → { ok, data } / { ok:false, error, code }.
 * CATATAN: di sini role/userId dikirim dari halaman hanya karena tidak ada backend.
 * Pada produksi, identitas dan role TIDAK PERNAH dikirim klien — backend membacanya dari sesi.
 */
import * as D from './demo-data.js';
import { isoDate } from '../utils/format.js';

const paginate = (arr, page = 1, pageSize = 10) => {
  const total = arr.length;
  const start = (page - 1) * pageSize;
  return { items: arr.slice(start, start + pageSize), page, pageSize, total };
};
const norm = (s) => String(s || '').toLowerCase();

// Override profil (foto, bio) hanya di memori — simulasi, tidak disimpan ke server/Drive.
export const profileOverrides = {};

const SCHEDULE_SLOTS = ['07.15–08.45', '09.00–10.30', '10.45–12.15', '13.00–14.30'];
const WEEK = {
  1: ['sb-mat', 'sb-fis', 'sb-qh', 'sb-ing'],
  2: ['sb-ar', 'sb-ind', 'sb-mat', 'sb-fqh'],
  3: ['sb-fis', 'sb-ing', 'sb-ar', 'sb-qh'],
  4: ['sb-fqh', 'sb-mat', 'sb-ind', 'sb-fis'],
  5: ['sb-qh', 'sb-ing', 'sb-ar'],
};
function scheduleToday() {
  const ids = WEEK[D.TODAY.getDay()] || [];
  return ids.map((sid, i) => {
    const sb = D.SUBJECTS.find((s) => s.id === sid);
    return { time: SCHEDULE_SLOTS[i], subject: sb.name, teacher: D.personById(sb.teacher).name, room: i % 2 ? 'R. 12' : 'R. 11' };
  });
}

const myAvg = (sid) => {
  const g = D.GRADES[sid];
  if (!g) return 0;
  const vals = Object.values(g).map(D.finalScore);
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
};

function billStats(list) {
  const total = list.reduce((s, b) => s + b.amount, 0);
  const paid = list.reduce((s, b) => s + b.paid, 0);
  return { total, paid, outstanding: total - paid, count: list.length, unpaid: list.filter((b) => b.status !== 'LUNAS').length };
}

function studentsFor(role, userId) {
  if (role === 'guru') {
    const t = D.personById(userId);
    return D.STUDENTS.filter((s) => (t?.classes || []).includes(s.classId)); // ASSIGNED
  }
  if (role === 'wali') return D.STUDENTS.filter((s) => s.guardianId === userId); // LINKED
  if (role === 'murid') return D.STUDENTS.filter((s) => s.id === userId); // OWN
  return D.STUDENTS; // ALL
}

const handlers = {
  'dashboard.summary': ({ role, userId }) => {
    const myClassStudents = D.STUDENTS.filter((s) => s.classId === D.MY_CLASS);
    const att = D.ATTENDANCE_TODAY;
    const present = myClassStudents.filter((s) => att[s.id] === 'H').length;
    const events = D.EVENTS.filter((e) => !e.roles || e.roles.includes(role)).sort((a, b) => a.offset - b.offset).slice(0, 4);
    const base = { role, events, schedule: scheduleToday(), todayIso: isoDate(D.TODAY) };

    if (['admin', 'kepsek', 'operator'].includes(role)) {
      const bs = billStats(D.BILLS.filter((b) => b.typeId === 'pt-spp'));
      const pending = D.LEAVES.filter((l) => l.status === 'MENUNGGU').length;
      const late = D.BILLS.filter((b) => b.status === 'TERLAMBAT').length;
      return {
        ...base,
        stats: {
          students: D.STUDENTS.filter((s) => s.status === 'ACTIVE').length,
          teachers: D.TEACHERS.length,
          classes: D.CLASSES.length,
          attendanceToday: 95.4,
          collected: bs.paid, billed: bs.total, outstanding: bs.outstanding,
        },
        attention: [
          { tone: 'warning', title: `${pending} pengajuan izin/sakit menunggu persetujuan`, to: '#/absensi', cta: 'Tinjau' },
          { tone: 'danger', title: `${late} tagihan SPP melewati jatuh tempo`, to: '#/keuangan', cta: 'Lihat tagihan' },
          { tone: 'info', title: 'Absensi XI IPS 1 hari ini belum disimpan', to: '#/absensi', cta: 'Buka absensi' },
        ],
        charts: { week: D.ATTENDANCE_WEEK, trend: D.ATTENDANCE_TREND, byClass: D.ATTENDANCE_BY_CLASS },
        activities: D.ACTIVITIES,
      };
    }
    if (role === 'guru') {
      const t = D.personById(userId);
      const subs = D.ASSIGNMENTS.filter((a) => a.subjectId === 'sb-mat' || a.submitted < a.total);
      return {
        ...base,
        teacher: t,
        stats: { classes: t.classes.length, students: studentsFor('guru', userId).length, toGrade: D.ASSIGNMENTS.reduce((s, a) => s + (a.total - a.submitted > 0 && a.due < D.TODAY ? 0 : a.submitted), 0) % 40 + 9, attendanceToday: Math.round((present / myClassStudents.length) * 1000) / 10 },
        attention: [
          { tone: 'info', title: `Absensi XI IPA 1 hari ini: ${present}/${myClassStudents.length} hadir`, to: '#/absensi', cta: 'Buka absensi' },
          { tone: 'warning', title: `${subs.length} tugas masih menunggu pengumpulan siswa`, to: '#/tugas', cta: 'Lihat tugas' },
        ],
        classes: t.classes.map((cid) => ({ ...D.classById(cid), count: D.STUDENTS.filter((s) => s.classId === cid).length })),
        assignments: D.ASSIGNMENTS.slice(0, 4),
      };
    }
    if (role === 'wali') {
      const child = D.STUDENTS.find((s) => s.guardianId === userId);
      const bills = D.BILLS.filter((b) => b.studentId === child.id);
      const out = bills.filter((b) => b.status !== 'LUNAS');
      return {
        ...base, child,
        stats: { attendance: 96.8, average: myAvg(child.id), outstanding: billStats(bills).outstanding, openTasks: D.ASSIGNMENTS.filter((a) => a.mine === 'BELUM').length },
        attention: out.length ? [{ tone: 'warning', title: `${out.length} tagihan belum lunas untuk ${child.name.split(' ')[1]}`, to: '#/keuangan', cta: 'Lihat tagihan' }] : [],
        bills: out,
        announcements: D.ANNOUNCEMENTS.filter((n) => n.targets.includes('wali')).slice(0, 3),
      };
    }
    // murid
    const me = D.studentById(userId);
    return {
      ...base, me,
      stats: { attendance: 96.8, average: myAvg(me.id), openTasks: D.ASSIGNMENTS.filter((a) => a.mine === 'BELUM').length, points: D.POINTS[me.id] || 0 },
      attention: D.ASSIGNMENTS.filter((a) => a.mine === 'BELUM').sort((a, b) => a.due - b.due).slice(0, 2)
        .map((a) => ({ tone: 'warning', title: `Tugas “${a.title}” jatuh tempo ${a.due.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`, to: '#/tugas', cta: 'Buka tugas' })),
      tasks: D.ASSIGNMENTS.filter((a) => a.mine === 'BELUM').sort((a, b) => a.due - b.due).slice(0, 4),
      announcements: D.ANNOUNCEMENTS.filter((n) => n.targets.includes('murid')).slice(0, 3),
    };
  },

  'student.list': ({ role, userId, q, classId, status, page = 1, pageSize = 8 }) => {
    let rows = studentsFor(role, userId);
    if (classId) rows = rows.filter((s) => s.classId === classId);
    if (status) rows = rows.filter((s) => s.status === status);
    if (q) rows = rows.filter((s) => norm(s.name).includes(norm(q)) || s.nis.includes(q));
    return paginate(rows, page, pageSize);
  },
  'student.get': ({ id }) => {
    const s = D.studentById(id);
    return { ...s, guardian: s.guardianId ? D.personById(s.guardianId) : null, className: D.classById(s.classId).name, homeroom: D.personById(D.classById(s.classId).homeroom) };
  },
  'teacher.list': ({ q, page = 1, pageSize = 8 }) => {
    let rows = D.TEACHERS.map((t) => ({ ...t, classNames: t.classes.map((c) => D.classById(c).name), homeroomName: t.homeroomOf ? D.classById(t.homeroomOf).name : '—' }));
    if (q) rows = rows.filter((t) => norm(t.name).includes(norm(q)) || norm(t.subject).includes(norm(q)));
    return paginate(rows, page, pageSize);
  },
  'class.list': () => D.CLASSES.map((c) => ({ ...c, count: D.STUDENTS.filter((s) => s.classId === c.id).length, homeroomName: D.personById(c.homeroom).name })),
  'subject.list': () => D.SUBJECTS.map((s) => ({ ...s, teacherName: D.personById(s.teacher).name })),

  'attendance.sheet': ({ classId }) => {
    const rows = D.STUDENTS.filter((s) => s.classId === classId);
    return { rows: rows.map((s) => ({ id: s.id, nis: s.nis, name: s.name, status: classId === D.MY_CLASS ? D.ATTENDANCE_TODAY[s.id] : 'H' })), classId };
  },
  'attendance.mine': () => ({ month: D.TODAY.getMonth(), year: D.TODAY.getFullYear(), days: D.PERSONA_ATTENDANCE }),
  'leave.list': ({ role, userId }) => {
    let rows = D.LEAVES;
    if (role === 'murid' || role === 'wali') {
      const ids = studentsFor(role, userId).map((s) => s.id);
      rows = rows.filter((l) => ids.includes(l.studentId));
    }
    return rows.map((l) => ({ ...l, studentName: D.studentById(l.studentId).name, className: D.classById(D.studentById(l.studentId).classId).name }));
  },

  'assignment.list': ({ role }) =>
    D.ASSIGNMENTS.map((a) => ({ ...a, subject: D.SUBJECTS.find((s) => s.id === a.subjectId).name, teacher: D.personById(D.SUBJECTS.find((s) => s.id === a.subjectId).teacher).name, className: D.classById(a.classId).name, role })),

  'grade.sheet': ({ subjectId }) => ({
    components: D.GRADE_COMPONENTS, kkm: D.KKM,
    rows: D.STUDENTS.filter((s) => s.classId === D.MY_CLASS).map((s) => ({ id: s.id, nis: s.nis, name: s.name, ...D.GRADES[s.id][subjectId] })),
  }),
  'grade.mine': ({ studentId }) => ({
    components: D.GRADE_COMPONENTS, kkm: D.KKM,
    rows: D.SUBJECTS.map((sb) => ({ subject: sb.name, teacher: D.personById(sb.teacher).name, ...D.GRADES[studentId][sb.id], final: D.finalScore(D.GRADES[studentId][sb.id]) })),
  }),
  'grade.classSummary': () => ({
    kkm: D.KKM,
    rows: D.SUBJECTS.map((sb) => {
      const fs = D.STUDENTS.filter((s) => s.classId === D.MY_CLASS).map((s) => D.finalScore(D.GRADES[s.id][sb.id]));
      return { subject: sb.name, teacher: D.personById(sb.teacher).name, avg: Math.round((fs.reduce((a, b) => a + b, 0) / fs.length) * 10) / 10, min: Math.min(...fs), max: Math.max(...fs), belowKkm: fs.filter((x) => x < D.KKM).length };
    }),
  }),

  'finance.summary': () => {
    const spp = D.BILLS.filter((b) => b.typeId === 'pt-spp');
    const by = (st) => spp.filter((b) => b.status === st).length;
    return { ...billStats(spp), lunas: by('LUNAS'), sebagian: by('SEBAGIAN'), belum: by('BELUM'), terlambat: by('TERLAMBAT'), types: D.PAYMENT_TYPES };
  },
  'bill.list': ({ role, userId, q, status, page = 1, pageSize = 8 }) => {
    const ids = studentsFor(role, userId).map((s) => s.id);
    let rows = D.BILLS.filter((b) => ids.includes(b.studentId)).map((b) => { const s = D.studentById(b.studentId); return { ...b, studentName: s.name, className: D.classById(s.classId).name }; });
    if (status) rows = rows.filter((b) => b.status === status);
    if (q) rows = rows.filter((b) => norm(b.studentName).includes(norm(q)));
    return paginate(rows, page, pageSize);
  },

  'document.list': ({ role, q, category }) => {
    let rows = D.DOCUMENTS.filter((d) => d.roles.includes(role));
    if (category) rows = rows.filter((d) => d.category === category);
    if (q) rows = rows.filter((d) => norm(d.title).includes(norm(q)));
    return rows.sort((a, b) => b.date - a.date);
  },
  'announcement.list': ({ role }) => D.ANNOUNCEMENTS.filter((n) => n.targets.includes(role) || ['admin', 'kepsek', 'operator'].includes(role)).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date - a.date),
  'event.list': ({ role }) => D.EVENTS.filter((e) => !e.roles || e.roles.includes(role)).map((e) => ({ ...e, date: new Date(D.TODAY.getTime() + e.offset * 86400000) })).sort((a, b) => a.offset - b.offset),

  'directory.list': ({ q, role, page = 1, pageSize = 12 }) => {
    let rows = D.PEOPLE;
    if (role) rows = rows.filter((p) => p.role === role);
    if (q) rows = rows.filter((p) => norm(p.name).includes(norm(q)) || norm(p.unit).includes(norm(q)));
    return paginate(rows, page, pageSize);
  },
  'profile.get': ({ id }) => {
    const p = D.personById(id);
    if (!p) return null;
    const ov = profileOverrides[id] || {};
    return {
      ...p,
      bio: ov.bio ?? D.BIOS[id] ?? 'Belum ada bio.',
      photo: ov.photo || null,
      achievements: D.ACHIEVEMENTS[id] || [],
      badges: D.BADGES[id] || [],
      points: D.POINTS[id] ?? null,
      children: p.children ? p.children.map((c) => D.studentById(c)) : null,
      guardian: p.guardianId ? D.personById(p.guardianId) : null,
      homeroomName: p.homeroomOf ? D.classById(p.homeroomOf).name : null,
    };
  },
  'system.accounts': () => D.ACCOUNTS,
};

export function handle(name, payload) {
  const fn = handlers[name];
  if (!fn) return { ok: false, error: 'Endpoint demo tidak dikenal.', code: 'INVALID_REQUEST' };
  try {
    return { ok: true, data: fn(payload || {}) };
  } catch (e) {
    return { ok: false, error: 'Terjadi kesalahan pada data demo.', code: 'SERVER_ERROR' };
  }
}
