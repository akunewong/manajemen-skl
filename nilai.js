import { html, raw, $, $$ } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, table, chip, alertBox } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { SUBJECTS, GRADE_COMPONENTS, KKM } from '../api/demo-data.js';
import { crumbsFor } from './shared.js';

const f1 = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
const final = (g) => GRADE_COMPONENTS.reduce((s, c) => s + (Number(g[c.key]) || 0) * c.weight, 0);
const note = alertBox('', 'info', html`Bobot (${GRADE_COMPONENTS.map((c) => `${c.label} ${c.weight * 100}%`).join(', ')}) dan KKM ${KKM} adalah <b>contoh demo</b>. Kurikulum dan format rapor menunggu konfirmasi madrasah (D-20).`);
const mark = (v) => (v < KKM ? chip('Di bawah KKM', 'bad') : chip('Tuntas', 'ok'));

async function mine(ctx, el) {
  await ctx.load(el, async () => {
    const d = await get('grade.mine', { studentId: ctx.role === 'murid' ? ctx.userId : 's-041' });
    const avg = d.rows.reduce((s, r) => s + r.final, 0) / d.rows.length;
    return html`<div class="stack"><section class="card card--pad row row--between" data-anim><div><div class="kpi__label">Rata-rata nilai akhir</div><div class="kpi__value num" data-count="${avg}" data-decimals="1">${f1(avg)}</div></div>${chip(`KKM ${d.kkm}`, 'primary')}</section>
      <section class="card" data-anim><div class="card__head"><h2 class="card__title">Nilai per mata pelajaran</h2></div><div class="card__body card__body--flush">${table({
        caption: 'Nilai per mata pelajaran', rows: d.rows, cols: [
          { label: 'Mata pelajaran', render: (r) => html`<div class="cell-person__name">${r.subject}</div><div class="cell-person__sub">${r.teacher}</div>` },
          ...GRADE_COMPONENTS.map((c) => ({ label: c.label, cls: 'col-num', render: (r) => r[c.key] })),
          { label: 'Nilai akhir', cls: 'col-num', render: (r) => html`<b>${f1(r.final)}</b>` },
          { label: 'Ketuntasan', render: (r) => mark(r.final) },
        ],
      })}</div></section>${note}</div>`;
  });
}

async function summary(ctx, el) {
  await ctx.load(el, async () => {
    const d = await get('grade.classSummary');
    return html`<section class="card" data-anim><div class="card__head"><h2 class="card__title">Ringkasan XI IPA 1</h2></div><div class="card__body card__body--flush">${table({
      caption: 'Ringkasan nilai kelas', rows: d.rows, cols: [
        { label: 'Mata pelajaran', render: (r) => html`<div class="cell-person__name">${r.subject}</div><div class="cell-person__sub">${r.teacher}</div>` },
        { label: 'Rata-rata', cls: 'col-num', render: (r) => html`<b>${f1(r.avg)}</b>` }, { label: 'Terendah', cls: 'col-num', render: (r) => f1(r.min) }, { label: 'Tertinggi', cls: 'col-num', render: (r) => f1(r.max) },
        { label: 'Di bawah KKM', cls: 'col-num', render: (r) => (r.belowKkm ? chip(`${r.belowKkm} siswa`, 'warn') : chip('0', 'ok')) },
      ],
    })}</div></section>`;
  });
}

async function grid(ctx, el, subjectId) {
  await ctx.load(el, async () => {
    const d = await get('grade.sheet', { subjectId });
    return html`<section class="card" data-anim><div class="card__body card__body--flush">${table({
      caption: 'Input nilai', rows: d.rows, cols: [
        { label: 'Siswa', render: (r) => html`<div class="cell-person__name">${r.name}</div><div class="cell-person__sub">NIS ${r.nis}</div>` },
        ...GRADE_COMPONENTS.map((c) => ({ label: c.label, cls: 'col-num', render: (r) => html`<input class="input input--num" type="number" inputmode="numeric" min="0" max="100" value="${r[c.key]}" data-gin data-sid="${r.id}" data-k="${c.key}" aria-label="${c.label} ${r.name}">` })),
        { label: 'Akhir', cls: 'col-num', render: (r) => html`<b class="num" data-final="${r.id}">${f1(final(r))}</b>` },
        { label: 'Status', render: (r) => html`<span data-mark="${r.id}">${mark(final(r))}</span>` },
      ],
    })}</div><div class="pager"><span class="small muted" data-avg></span><button class="btn btn--primary btn--sm" data-action="grade-save">Simpan nilai</button></div></section>`;
  });
  recalc(el);
}

function recalc(root) {
  const rows = {};
  $$('[data-gin]', root).forEach((i) => { (rows[i.dataset.sid] ||= {})[i.dataset.k] = i.value; });
  let sum = 0, n = 0;
  Object.entries(rows).forEach(([sid, g]) => {
    const v = final(g); sum += v; n++;
    const f = $(`[data-final="${sid}"]`, root); if (f) f.textContent = f1(v);
    const m = $(`[data-mark="${sid}"]`, root); if (m) m.innerHTML = String(mark(v));
  });
  const a = $('[data-avg]', root); if (a && n) a.textContent = `Rata-rata kelas: ${f1(sum / n)}`;
}

export default {
  render(ctx) {
    const r = ctx.role; const own = r === 'wali' || r === 'murid';
    const title = r === 'wali' ? 'Nilai Anak' : 'Nilai';
    if (own) return html`${pageHead({ crumbs: crumbsFor(title), title, subtitle: 'Hasil belajar semester berjalan (hanya baca).' })}<div data-region="mine"></div>`;
    const edit = can.editGrades(r);
    const subs = r === 'guru' ? SUBJECTS.filter((s) => s.id === 'sb-mat') : SUBJECTS;
    return html`${pageHead({ crumbs: crumbsFor('Nilai'), title: 'Nilai', subtitle: r === 'guru' ? 'Input nilai mata pelajaran yang Anda ampu.' : 'Ringkasan dan input nilai kelas XI IPA 1.' })}
      <div class="stack">${r !== 'guru' ? html`<div data-region="sum"></div>` : ''}
      <section class="card" data-anim><div class="toolbar"><div class="field"><label class="sr-only" for="g-sub">Mata pelajaran</label><select class="select" id="g-sub">${subs.map((s) => html`<option value="${s.id}">${s.name} — XI IPA 1</option>`)}</select></div>${edit ? '' : chip('Hanya lihat')}</div></section>
      <div data-region="grid"></div>${note}</div>`;
  },
  async mount(root, ctx) {
    if (ctx.role === 'wali' || ctx.role === 'murid') return mine(ctx, $('[data-region="mine"]', root));
    const g = $('[data-region="grid"]', root);
    $('#g-sub', root).addEventListener('change', (e) => grid(ctx, g, e.target.value));
    root.addEventListener('input', (e) => { if (e.target.matches('[data-gin]')) recalc(root); });
    await Promise.all([ctx.role !== 'guru' ? summary(ctx, $('[data-region="sum"]', root)) : null, grid(ctx, g, $('#g-sub', root).value)]);
  },
};
registerActions({ 'grade-save': () => toast('Demo: nilai tidak disimpan. Nilai FINAL terkunci dan rapor memakai snapshot (Tahap 6).', { tone: 'ok' }) });
void raw;
