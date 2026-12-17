import { html, raw, $, $$ } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, statusChip, chip, emptyState } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { can } from '../permission/access.js';
import { SUBJECTS, CLASSES } from '../api/demo-data.js';
import { crumbsFor, dueLabel } from './shared.js';
import { fmtDate } from '../utils/format.js';

const S = { filter: 'all' };
let cache = [];

function card(a, role) {
  const mine = role === 'murid' || role === 'wali';
  const staff = !mine;
  const pct = Math.round((a.submitted / a.total) * 100);
  return html`<article class="card card--pad task" data-anim>
    <div class="row row--between"><span class="chip chip--primary">${a.subject}</span>${mine ? statusChip(a.mine === 'BELUM' ? 'BELUM_TUGAS' : a.mine) : chip(`${a.submitted}/${a.total} terkumpul`, pct === 100 ? 'ok' : 'warn')}</div>
    <h3>${a.title}</h3><p class="small muted">${a.desc}</p>
    ${staff ? html`<div class="progress ${pct < 50 ? 'progress--warn' : ''}" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Pengumpulan ${pct}%"><span style="width:${pct}%"></span></div>` : ''}
    <div class="row row--between task__foot"><span class="small ${a.due < new Date() && a.mine === 'BELUM' ? 'task__late' : 'muted'}">${icon('clock', 14)} Tenggat ${fmtDate(a.due, { day: 'numeric', month: 'short' })} · ${dueLabel(a.due)}</span>
      ${role === 'murid' && a.mine === 'BELUM' ? html`<button class="btn btn--primary btn--sm" data-action="task-submit" data-id="${a.id}">${icon('upload', 16)} Kumpulkan</button>` : ''}
      ${role === 'murid' && a.mine === 'DINILAI' ? html`<span class="chip chip--ok num">Nilai ${a.score}</span>` : ''}
      ${staff ? html`<button class="btn btn--sm" data-action="task-check" data-id="${a.id}">Periksa</button>` : ''}</div>
  </article>`;
}

function renderList(root, role) {
  const mine = role === 'murid' || role === 'wali';
  let rows = cache;
  if (S.filter === 'open') rows = rows.filter((a) => (mine ? a.mine === 'BELUM' : a.submitted < a.total));
  if (S.filter === 'done') rows = rows.filter((a) => (mine ? a.mine !== 'BELUM' : a.submitted === a.total));
  $('[data-region="tasks"]', root).innerHTML = String(rows.length ? html`<div class="grid grid--auto">${rows.map((a) => card(a, role))}</div>` : emptyState({ icon: 'listChecks', title: 'Tidak ada tugas', text: 'Tidak ada tugas yang cocok dengan filter ini.' }));
}

export default {
  render(ctx) {
    const r = ctx.role;
    return html`${pageHead({
      crumbs: crumbsFor('Tugas'), title: 'Tugas',
      subtitle: r === 'wali' ? 'Tugas anak Anda (hanya baca).' : r === 'murid' ? 'Tugas kelas XI IPA 1.' : 'Tugas dan pengumpulan siswa.',
      actions: can.createAssignment(r) ? html`<button class="btn btn--primary" data-action="task-new">${icon('plus', 18)} Buat tugas</button>` : '',
    })}
    <div class="chips" role="group" aria-label="Filter tugas" data-anim style="margin-bottom:var(--gap)">${[['all', 'Semua'], ['open', 'Belum selesai'], ['done', 'Selesai']].map(([k, l]) => html`<button class="chip-btn" data-action="task-filter" data-f="${k}" aria-pressed="${S.filter === k}">${l}</button>`)}</div>
    <div data-region="tasks"></div>`;
  },
  async mount(root, ctx) {
    root._tugasRole = ctx.role;
    await ctx.load($('[data-region="tasks"]', root), async () => {
      cache = (await get('assignment.list')).sort((a, b) => a.due - b.due);
      return html`<div></div>`;
    });
    renderList(root, ctx.role);
  },
};

registerActions({
  'task-filter': (el) => { S.filter = el.dataset.f; $$('[data-action="task-filter"]').forEach((b) => b.setAttribute('aria-pressed', String(b === el))); const m = $('#main'); renderList(m, m._tugasRole); },
  'task-new': () => openModal({
    title: 'Buat tugas (demo)', description: 'Tugas tidak disimpan pada Tahap 1.',
    body: html`<div class="form-grid form-grid--2">
      <div class="field span-2"><label for="t-title">Judul</label><input class="input" id="t-title" required><span class="field__error" data-err hidden>Judul wajib diisi.</span></div>
      <div class="field"><label for="t-sub">Mata pelajaran</label><select class="select" id="t-sub">${SUBJECTS.map((s) => html`<option>${s.name}</option>`)}</select></div>
      <div class="field"><label for="t-cls">Kelas</label><select class="select" id="t-cls">${CLASSES.map((c) => html`<option>${c.name}</option>`)}</select></div>
      <div class="field"><label for="t-due">Tenggat</label><input class="input" id="t-due" type="date"></div>
      <div class="field span-2"><label for="t-desc">Petunjuk</label><textarea class="textarea" id="t-desc"></textarea></div></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Terbitkan</button>`,
    onSubmit: (p) => {
      const t = p.querySelector('#t-title'); const bad = !t.value.trim();
      p.querySelector('[data-err]').hidden = !bad; t.setAttribute('aria-invalid', String(bad));
      if (bad) { t.focus(); return false; }
      toast('Demo: tugas tidak disimpan.', { tone: 'ok' });
    },
  }),
  'task-check': () => toast('Demo: halaman pemeriksaan pengumpulan dibangun pada modul Akademik (Tahap 6).', { tone: 'info' }),
  'task-submit': (el) => {
    const a = cache.find((x) => x.id === el.dataset.id);
    openModal({
      title: `Kumpulkan: ${a.title}`, description: 'Simulasi: berkas hanya dipratinjau di perangkat ini; tidak diunggah ke server atau Google Drive.',
      body: html`<div class="field"><label for="s-file">Berkas tugas</label><input class="input" id="s-file" type="file" accept="image/*,.pdf,.doc,.docx"><span class="field__hint">Maks. 5 MB (batas final diukur di Tahap 2).</span></div><p class="small" data-fileinfo style="margin-top:.75rem"></p>
        <div class="field" style="margin-top:1rem"><label for="s-note">Catatan untuk guru (opsional)</label><textarea class="textarea" id="s-note"></textarea></div>`,
      footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Kirim</button>`,
      onOpen: (d) => d.querySelector('#s-file').addEventListener('change', (e) => { const f = e.target.files[0]; d.querySelector('[data-fileinfo]').textContent = f ? `Dipilih: ${f.name} (${Math.round(f.size / 1024)} KB)` : ''; }),
      onSubmit: (p) => { if (!p.querySelector('#s-file').files.length) { toast('Pilih berkas terlebih dahulu.', { tone: 'warn' }); return false; } toast('Demo: pengumpulan hanya simulasi lokal.', { tone: 'ok' }); },
    });
  },
});
void raw;
