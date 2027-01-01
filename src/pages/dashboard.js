import { getUserId } from '../auth/identity.js';
import { html } from '../utils/dom.js';
import { call, get } from '../api/client.js';
import { pageHead, avatar, chip } from '../components/ui.js';
import { barChart, hBars, lineChart } from '../components/charts.js';
import { icon } from '../components/icons.js';
import { greeting, fmtDay, rupiah, pct } from '../utils/format.js';
import { SCHOOL, ROLES, IS_DEMO } from '../config/app.js';
import { getMe } from '../auth/identity.js';
import { personById } from '../api/demo-data.js';
import { kpiStrip, attentionCard, agendaCard, scheduleCard, dueLabel } from './shared.js';

const first = (n) => n.replace(/^(H\.|Hj\.|Dr\.|Drs\.|Bapak|Ibu)\s+/i, '').split(/[ ,]/)[0];

export default {
  render(ctx) {
    const me = IS_DEMO ? personById(ctx.userId) : (getMe() || { name: '' });
    return html`${pageHead({
      crumbs: [{ label: 'Beranda' }, { label: 'Dashboard' }],
      title: `${greeting()}, ${first(me.name || '') || 'Pengguna'}`,
      subtitle: `${fmtDay(new Date())} · Tahun ajaran ${SCHOOL.academicYear} ${SCHOOL.semester} · ${ROLES[ctx.role].label}`,
    })}<div data-region="dash"></div>`;
  },

  async mount(root, ctx) {
    if (!IS_DEMO) return mountReal(root, ctx);
    await ctx.load(root.querySelector('[data-region="dash"]'), async () => {
      const d = await get('dashboard.summary');
      return VIEWS[ctx.role === 'admin' || ctx.role === 'kepsek' || ctx.role === 'operator' ? 'staff' : ctx.role](d, ctx);
    });
  },
};

const VIEWS = {
  staff(d) {
    const s = d.stats;
    return html`<div class="stack">
      ${attentionCard(d.attention)}
      ${kpiStrip([
        { label: 'Siswa aktif', count: s.students, sub: `${s.classes} kelas` },
        { label: 'Guru', count: s.teachers, sub: 'Terdaftar' },
        { label: 'Kehadiran hari ini', count: s.attendanceToday, decimals: 1, suffix: '%', sub: 'Seluruh kelas', tone: 'ok' },
        { label: 'SPP terkumpul', count: s.collected / 1e6, decimals: 1, prefix: 'Rp ', suffix: ' jt', sub: `${String(pct(s.collected, s.billed)).replace('.', ',')}% dari ${rupiah(s.billed)}` },
        { label: 'Sisa tagihan SPP', count: s.outstanding / 1e6, decimals: 1, prefix: 'Rp ', suffix: ' jt', sub: 'Bulan berjalan', tone: 'warn' },
      ])}
      <div class="split">
        <div class="stack">
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Kehadiran</h2><span class="chip">Demo</span></div>
            <div class="card__body"><div class="grid grid--auto">
              <div><h3 class="chart-title">Minggu ini</h3>${barChart(d.charts.week, { min: 85, max: 100, label: 'Kehadiran minggu ini' })}</div>
              <div><h3 class="chart-title">Tren 6 bulan</h3>${lineChart(d.charts.trend, { min: 92, max: 98, label: 'Tren kehadiran 6 bulan' })}</div>
            </div></div></section>
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Kehadiran per kelas</h2></div>
            <div class="card__body">${hBars(d.charts.byClass, { max: 100, label: 'Kehadiran per kelas' })}</div></section>
        </div>
        <div class="stack">
          ${agendaCard(d.events)}
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Aktivitas terbaru</h2></div>
            <div class="card__body"><ul class="list">${d.activities.map((a) => html`<li><span class="list__main"><span class="small"><b>${a.who}</b> ${a.what}</span></span><span class="xs muted nowrap">${a.when}</span></li>`)}</ul></div></section>
        </div>
      </div></div>`;
  },

  guru(d) {
    const s = d.stats;
    return html`<div class="stack">
      ${attentionCard(d.attention)}
      ${kpiStrip([
        { label: 'Kelas diampu', count: s.classes, sub: 'Sesuai penugasan' },
        { label: 'Siswa', count: s.students, sub: 'Pada kelas Anda' },
        { label: 'Pengumpulan tugas', count: s.toGrade, sub: 'Menunggu pemeriksaan', tone: 'warn' },
        { label: 'Kehadiran XI IPA 1', count: s.attendanceToday, decimals: 1, suffix: '%', sub: 'Hari ini', tone: 'ok' },
      ])}
      <div class="split">
        <div class="stack">
          ${scheduleCard(d.schedule)}
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Tugas terbaru</h2><a class="btn btn--ghost btn--sm" href="#/tugas">Semua</a></div>
            <div class="card__body"><ul class="list">${d.assignments.map((a) => html`<li><span class="list__main"><span class="list__title">${a.title}</span><span class="small muted">Tenggat ${dueLabel(a.due)}</span></span>
              <span class="chip ${a.submitted === a.total ? 'chip--ok' : 'chip--warn'} num">${a.submitted}/${a.total}</span></li>`)}</ul></div></section>
        </div>
        <div class="stack">
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Kelas saya</h2></div>
            <div class="card__body"><ul class="list">${d.classes.map((c) => html`<li><span class="avatar avatar--sm" style="background:var(--primary);color:var(--on-primary)" aria-hidden="true">${icon('users', 16)}</span><span class="list__main"><span class="list__title">${c.name}</span><span class="small muted">${c.count} siswa</span></span>${c.homeroom === d.teacher.id ? chip('Wali kelas', 'primary') : ''}</li>`)}</ul></div></section>
          ${agendaCard(d.events)}
        </div>
      </div></div>`;
  },

  wali(d) {
    const s = d.stats;
    return html`<div class="stack">
      <section class="card card--pad child" data-anim>${avatar(d.child, 'lg')}<div class="grow"><div class="small muted">Anak Anda</div><h2>${d.child.name}</h2><div class="row">${chip(d.child.className, 'primary')}<span class="small muted">NIS ${d.child.nis}</span></div></div><a class="btn" href="#/profil/${d.child.id}">Lihat profil</a></section>
      ${attentionCard(d.attention)}
      ${kpiStrip([
        { label: 'Kehadiran', count: s.attendance, decimals: 1, suffix: '%', sub: 'Bulan ini', tone: 'ok' },
        { label: 'Rata-rata nilai', count: s.average, decimals: 1, sub: 'Semester ini' },
        { label: 'Tugas belum selesai', count: s.openTasks, sub: 'Perlu dipantau', tone: 'warn' },
        { label: 'Sisa tagihan', count: s.outstanding / 1000, decimals: 0, prefix: 'Rp ', suffix: ' rb', sub: 'Belum lunas' },
      ])}
      <div class="split">
        <div class="stack">${scheduleCard(d.schedule, 'Jadwal anak hari ini')}${annCard(d.announcements)}</div>
        <div class="stack">${agendaCard(d.events)}</div>
      </div></div>`;
  },

  murid(d) {
    const s = d.stats;
    return html`<div class="stack">
      ${attentionCard(d.attention)}
      ${kpiStrip([
        { label: 'Kehadiran', count: s.attendance, decimals: 1, suffix: '%', sub: 'Bulan ini', tone: 'ok' },
        { label: 'Rata-rata nilai', count: s.average, decimals: 1, sub: 'Semester ini' },
        { label: 'Tugas aktif', count: s.openTasks, sub: 'Belum dikumpulkan', tone: 'warn' },
        { label: 'Poin prestasi', count: s.points, sub: 'Poin positif' },
      ])}
      <div class="split">
        <div class="stack">
          ${scheduleCard(d.schedule)}
          <section class="card" data-anim><div class="card__head"><h2 class="card__title">Tugas mendatang</h2><a class="btn btn--ghost btn--sm" href="#/tugas">Semua</a></div>
            <div class="card__body"><ul class="list">${d.tasks.map((a) => html`<li><span class="list__main"><span class="list__title">${a.title}</span><span class="small muted">${a.subject || ''} Tenggat ${dueLabel(a.due)}</span></span>${chip(dueLabel(a.due), 'warn')}</li>`)}</ul></div></section>
        </div>
        <div class="stack">${agendaCard(d.events)}${annCard(d.announcements)}</div>
      </div></div>`;
  },
};

function annCard(list) {
  return html`<section class="card" data-anim><div class="card__head"><h2 class="card__title">Pengumuman</h2><a class="btn btn--ghost btn--sm" href="#/pengumuman">Semua</a></div>
    <div class="card__body"><ul class="list">${list.map((n) => html`<li><span class="list__main"><span class="list__title">${n.title}</span><span class="small muted">${n.author}</span></span></li>`)}</ul></div></section>`;
}

// ---- Mode API: data sungguhan dari backend. Setiap panel gagal-sendiri (FORBIDDEN/kosong tidak merusak halaman). ----
const STAFF = ['admin', 'kepsek', 'operator'];
const safe = (p) => p.catch(() => null);
const today = () => new Date().toISOString().slice(0, 10);
const DASH_KEY = 'sms.dash';
const readSaved = () => { try { const x = JSON.parse(sessionStorage.getItem(DASH_KEY)); return x && x.owner === getUserId() ? x.data : null; } catch { return null; } };

/** Satu permintaan; bila backend lama belum punya dashboard.summary, kembali ke permintaan per bagian. */
async function fetchDash(staff) {
  const res = await call('dashboard.summary', { from: today(), staff });
  if (res.ok) return res.data;
  if (res.code !== 'NOT_FOUND') throw new Error(res.error);
  const [ann, ev, st, cl, fin] = await Promise.all([
    safe(get('announcement.list', { limit: 5 })), safe(get('event.list', { from: today(), limit: 5 })),
    staff ? safe(get('master.students.list', {})) : null, staff ? safe(get('master.classes.list', {})) : null, staff ? safe(get('finance.summary', {})) : null,
  ]);
  const active = (r) => (r ? r.items.filter((x) => x.status === 'ACTIVE').length : null);
  return { announcements: ann, events: ev, students: active(st), classes: active(cl), finance: fin ? fin.totals : null };
}

function view(d, staff, note) {
    const ann = d.announcements, ev = d.events, fin = d.finance ? { totals: d.finance } : null, students = d.students;
    const money = (n) => `Rp ${new Intl.NumberFormat('id-ID').format(n)}`;
    return html`<div class="stack">
      ${note ? html`<p class="small muted" role="status">${note}</p>` : ''}
      ${staff ? kpiStrip(flat(note, [
        { label: 'Siswa aktif', ...(students == null ? { text: '—' } : { count: students }), sub: d.classes == null ? '' : `${d.classes} kelas aktif` },
        ...(fin ? [{ label: 'Total ditagih', count: fin.totals.billed / 1e6, decimals: 1, prefix: 'Rp ', suffix: ' jt', sub: `${fin.totals.bills} tagihan` },
          { label: 'Terkumpul', count: fin.totals.paid / 1e6, decimals: 1, prefix: 'Rp ', suffix: ' jt', sub: 'Pembayaran terkonfirmasi', tone: 'ok' },
          { label: 'Sisa tagihan', count: fin.totals.outstanding / 1e6, decimals: 1, prefix: 'Rp ', suffix: ' jt', sub: fin.totals.overdue ? `Lewat jatuh tempo ${money(fin.totals.overdue)}` : 'Tidak ada tunggakan', tone: fin.totals.overdue ? 'warn' : 'ok' }] : []),
      ])) : ''}
      <div class="split">
        <section class="card" data-anim><div class="card__head"><h2 class="card__title">Pengumuman</h2></div><div class="card__body">
          ${ann && ann.items.length ? html`<ul class="list">${ann.items.map((a) => html`<li><span class="list__main"><b>${a.title}</b><span class="small">${a.publicationDate}${a.isPinned ? ' · disematkan' : ''}</span></span></li>`)}</ul>` : html`<p class="small">Belum ada pengumuman.</p>`}
        </div></section>
        <section class="card" data-anim><div class="card__head"><h2 class="card__title">Agenda</h2></div><div class="card__body">
          ${ev && ev.items.length ? html`<ul class="list">${ev.items.map((e) => html`<li><span class="list__main"><b>${e.title}</b><span class="small">${e.startDate}${e.endDate ? ` – ${e.endDate}` : ''}${e.location ? ` · ${e.location}` : ''}${e.status === 'CANCELLED' ? ' · DIBATALKAN' : ''}</span></span></li>`)}</ul>` : html`<p class="small">Tidak ada agenda mendatang.</p>`}
        </div></section>
      </div></div>`;
}
const flat = (still, items) => (still ? items.map(({ count, ...k }) => (count == null ? k : { ...k, text: `${k.prefix || ''}${count.toLocaleString('id-ID', { maximumFractionDigits: k.decimals || 0 })}${k.suffix || ''}` })) : items);

async function mountReal(root, ctx) {
  const staff = STAFF.includes(ctx.role), saved = readSaved();
  await ctx.load(root.querySelector('[data-region="dash"]'), async () => {
    try {
      const data = await fetchDash(staff);
      try { sessionStorage.setItem(DASH_KEY, JSON.stringify({ owner: getUserId(), data })); } catch { /* penyimpanan penuh/ditolak */ }
      return view(data, staff);
    } catch (e) {
      if (saved) return view(saved, staff, `Gagal memperbarui (${e.message}). Menampilkan data terakhir.`);
      throw e;
    }
  }, saved ? { skeleton: view(saved, staff, 'Memperbarui…') } : undefined);
}
