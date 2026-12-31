import { html, $, setHTML } from '../utils/dom.js';
import { get } from '../api/client.js';
import { pageHead, avatar, chip, alertBox, emptyState } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { openModal } from '../components/modal.js';
import { toast } from '../components/toast.js';
import { registerActions } from '../components/actions.js';
import { ROLES } from '../config/app.js';
import { profileOverrides } from '../api/demoApi.js';
import { personById } from '../api/demo-data.js';
import { rerender } from '../router/router.js';

let viewing = null;

const view = (p, isMe) => html`<div class="stack">
  <section class="card card--pad profile" data-anim>
    <div class="profile__photo">${avatar(p, 'xl')}${isMe ? html`<button class="btn btn--sm" data-action="pf-photo">${icon('camera', 16)} Ubah foto</button>` : ''}</div>
    <div class="profile__main"><div class="row"><h2>${p.name}</h2>${chip(ROLES[p.role].label, 'primary')}</div>
      <p class="muted">${p.unit}${p.homeroomName ? ` · Wali kelas ${p.homeroomName}` : ''}${p.className ? '' : ''}</p>
      <p class="profile__bio">${p.bio}</p>
      ${isMe ? html`<button class="btn btn--sm" data-action="pf-bio">${icon('edit', 16)} Ubah bio</button>` : ''}
      ${p.children ? html`<p class="small muted" style="margin-top:.75rem">Wali dari: ${p.children.map((c) => html`<a href="#/profil/${c.id}">${c.name}</a> `)}</p>` : ''}
      ${p.guardian ? html`<p class="small muted" style="margin-top:.75rem">Wali murid: <a href="#/profil/${p.guardian.id}">${p.guardian.name}</a></p>` : ''}</div>
  </section>
  <div class="split split--even">
    <section class="card" data-anim><div class="card__head"><h2 class="card__title">Prestasi</h2></div><div class="card__body">${p.achievements.length ? html`<ul class="list">${p.achievements.map((a) => html`<li>${icon('award', 20)}<span class="list__main"><span class="list__title">${a.title}</span><span class="small muted">${a.level} · ${a.year}</span></span>${a.verified ? chip('Terverifikasi', 'ok') : chip('Menunggu verifikasi', 'warn')}</li>`)}</ul>` : html`<p class="muted small">Belum ada prestasi tercatat.</p>`}</div></section>
    <section class="card" data-anim><div class="card__head"><h2 class="card__title">Achievement</h2>${p.points != null ? chip(`${p.points} poin`, 'accent') : ''}</div><div class="card__body">${p.badges.length ? html`<ul class="badges">${p.badges.map((b) => html`<li class="badge badge--${b.tone}"><span class="badge__ico">${icon('star', 20)}</span><b>${b.label}</b><span class="xs">${b.desc}</span></li>`)}</ul>` : html`<p class="muted small">Belum ada achievement.</p>`}</div></section>
  </div>
  ${isMe ? alertBox('accent', 'info', 'Perubahan foto dan bio hanya tersimpan di memori halaman ini (simulasi) dan hilang saat dimuat ulang. Tidak ada berkas yang diunggah ke Google Drive.') : alertBox('', 'lock', 'Anda melihat profil pengguna lain. Hanya informasi publik yang ditampilkan.')}
</div>`;

export default {
  render(ctx) {
    const id = ctx.params[0] || ctx.userId;
    const isMe = id === ctx.userId;
    const name = personById(id)?.name || 'Profil';
    return html`${pageHead({ crumbs: isMe ? [{ label: 'Beranda', href: '#/dashboard' }, { label: 'Profil' }] : [{ label: 'Beranda', href: '#/dashboard' }, { label: 'Direktori', href: '#/direktori' }, { label: name }], title: isMe ? 'Profil Saya' : 'Profil Pengguna',
      actions: isMe ? '' : html`<a class="btn" href="#/direktori">${icon('chevronLeft', 16)} Kembali ke Direktori</a>` })}<div data-region="pf"></div>`;
  },
  async mount(root, ctx) {
    const id = ctx.params[0] || ctx.userId;
    await ctx.load($('[data-region="pf"]', root), async () => {
      const p = await get('profile.get', { id });
      viewing = p;
      if (!p) return emptyState({ icon: 'user', title: 'Profil tidak ditemukan', text: 'Pengguna tidak ada.' });
      return view(p, id === ctx.userId);
    });
  },
};

registerActions({
  'pf-bio': () => openModal({
    title: 'Ubah bio', body: html`<div class="field"><label for="bio">Bio</label><textarea class="textarea" id="bio" maxlength="240">${viewing.bio}</textarea><span class="field__hint">Maksimal 240 karakter. Jangan menulis data pribadi sensitif.</span></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Simpan</button>`,
    onSubmit: (p) => { (profileOverrides[viewing.id] ||= {}).bio = p.querySelector('#bio').value.trim() || 'Belum ada bio.'; toast('Bio diperbarui (simulasi lokal).', { tone: 'ok' }); setTimeout(rerender, 220); },
  }),
  'pf-photo': () => openModal({
    title: 'Ubah foto profil', description: 'Pratinjau lokal. Tidak diunggah ke server atau Google Drive.',
    body: html`<div class="stack"><div class="row" style="justify-content:center"><div data-prev>${avatar(viewing, 'xl')}</div></div>
      <div class="field"><label for="ph">Pilih gambar (JPG/PNG, maks. 2 MB)</label><input class="input" id="ph" type="file" accept="image/png,image/jpeg,image/webp"><span class="field__error" data-err hidden></span></div></div>`,
    footer: html`<button type="button" class="btn" data-close>Batal</button><button type="submit" class="btn btn--primary">Gunakan foto</button>`,
    onOpen: (d) => d.querySelector('#ph').addEventListener('change', (e) => {
      const f = e.target.files[0]; const err = d.querySelector('[data-err]'); err.hidden = true;
      if (!f) return;
      if (!/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 2 * 1024 * 1024) { err.textContent = 'Berkas harus gambar JPG/PNG/WebP dan maksimal 2 MB.'; err.hidden = false; e.target.value = ''; return; }
      const url = URL.createObjectURL(f); d._photo = url;
      setHTML(d.querySelector('[data-prev]'), html`<span class="avatar avatar--xl"><img src="${url}" alt="Pratinjau foto"></span>`);
    }),
    onSubmit: (p) => {
      const d = p.closest('dialog');
      if (!d._photo) { toast('Pilih gambar terlebih dahulu.', { tone: 'warn' }); return false; }
      (profileOverrides[viewing.id] ||= {}).photo = d._photo; toast('Foto diperbarui (simulasi lokal).', { tone: 'ok' }); setTimeout(rerender, 220);
    },
  }),
});
