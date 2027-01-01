/** Profil dan Direktori (mode API). Privasi ditegakkan backend: yang tidak boleh dilihat tidak pernah dikirim. */
import { html } from '../../utils/dom.js';
import { call, get } from '../../api/client.js';
import { pageHead, chip, field } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { crumbsFor } from '../shared.js';
import { changePassword } from '../../auth/session.js';
import { formModal } from './akun.js';
import { sheet, fileToProof } from './keuangan.js';

const ROLE = { ADMIN: 'Admin', KEPALA_SEKOLAH: 'Kepala Sekolah', OPERATOR: 'Operator', GURU: 'Guru', WALI_MURID: 'Wali Murid', MURID: 'Murid' };
const FIELD = { PHOTO: 'Foto', BIO: 'Bio', EMAIL: 'Email', PHONE: 'Telepon', CLASS_OR_UNIT: 'Kelas/unit', ACHIEVEMENTS: 'Prestasi' };
const VIS = [['ONLY_ME', 'Hanya saya'], ['STAFF', 'Guru dan staf'], ['ALL_USERS', 'Semua pengguna']];
const val = (p, id) => p.querySelector('#' + id).value.trim();
const input = (id, label, type = 'text', value = '') => field({ id, label, children: html`<input class="input" id="${id}" type="${type}" value="${value}" autocomplete="off">` });
const done = (res, msg) => { if (res.ok) toast(msg, { tone: 'ok' }); return res; };
const facts = (p) => html`<p>${(p.roles || []).map((r) => chip(ROLE[r] || r, 'info'))}</p>${p.classOrUnit ? html`<p>${p.classOrUnit}</p>` : ''}${p.bio ? html`<p style="white-space:pre-wrap">${p.bio}</p>` : ''}${p.email ? html`<p>${p.email}</p>` : ''}${p.phone ? html`<p>${p.phone}</p>` : ''}
  ${(p.achievements || []).map((a) => html`<p class="small">${a.title}</p>`)}`;
async function photo(userId) {
  const r = await call('profile.photo.get', userId ? { userId } : {});
  return r.ok && r.data.hasPhoto ? html`<img src="data:${r.data.mimeType};base64,${r.data.dataBase64}" alt="Foto profil" style="width:96px;height:96px;object-fit:cover;border-radius:50%">` : '';
}

export const profil = {
  render: () => html`${pageHead({ crumbs: crumbsFor('Profil'), title: 'Profil Saya' })}<div class="stack" data-region="me"></div>`,
  async mount(root, ctx) {
    let me = null;
    const load = () => ctx.load(root.querySelector('[data-region="me"]'), async () => {
      me = (await get('profile.get')).profile;
      const btn = (k, label) => html`<button class="btn btn--sm" data-pf="${k}">${label}</button>`;
      return html`<section class="card card--pad stack">${await photo()}<h2 class="card__title">${me.fullName}</h2><p class="small muted">${me.username}</p>${facts(me)}
        <div class="row" style="gap:.35rem;flex-wrap:wrap">${btn('edit', 'Ubah profil')}${btn('photo', 'Ganti foto')}${me.photoFileId ? btn('delphoto', 'Hapus foto') : ''}${btn('privacy', 'Privasi')}${btn('pass', 'Ganti password')}</div></section>`;
    });
    const edit = () => {
      const staff = me.roles.some((r) => ['ADMIN', 'KEPALA_SEKOLAH', 'OPERATOR', 'GURU'].includes(r));
      const keys = [['bio', 'Bio', 'text'], ['email', 'Email', 'email'], ['phone', 'Telepon', 'tel'], ...(staff ? [['workUnit', 'Unit kerja', 'text']] : [])];
      formModal({
        title: 'Ubah profil', submitLabel: 'Simpan', body: html`<div class="stack">${keys.map(([k, l, t]) => input('p-' + k, l, t, me[k]))}</div>`,
        run: async (p) => {
          const payload = {}; keys.forEach(([k]) => { if (val(p, 'p-' + k) !== me[k]) payload[k] = val(p, 'p-' + k); });
          if (!Object.keys(payload).length) return { error: 'Tidak ada perubahan.' };
          return done(await call('profile.update', payload), 'Profil disimpan.');
        }, onDone: load,
      });
    };
    const privacy = () => formModal({
      title: 'Privasi', submitLabel: 'Simpan',
      body: html`<div class="stack">${Object.entries(FIELD).map(([k, l]) => field({ id: 'v-' + k, label: l, children: html`<select class="select" id="v-${k}">${VIS.map(([v, t]) => html`<option value="${v}" ${me.privacy[k] === v ? 'selected' : ''}>${t}</option>`)}</select>` }))}</div>`,
      run: async (p) => {
        for (const k of Object.keys(FIELD)) {
          if (val(p, 'v-' + k) === me.privacy[k]) continue;
          const r = await call('profile.setPrivacy', { field: k, visibility: val(p, 'v-' + k) }); if (!r.ok) return r;
        }
        return done({ ok: true }, 'Privasi disimpan.');
      }, onDone: load,
    });
    const upload = () => formModal({
      title: 'Ganti foto', submitLabel: 'Unggah', body: field({ id: 'ph', label: 'Foto (JPG, PNG, WebP)', children: html`<input class="input" id="ph" type="file" accept="image/jpeg,image/png,image/webp">` }),
      run: async (p) => { const f = p.querySelector('#ph').files[0]; if (!f) return { error: 'Pilih foto.' }; const u = await fileToProof(f); return done(await call('profile.photo.upload', { mimeType: u.mimeType, dataBase64: u.dataBase64 }), 'Foto diperbarui.'); },
      onDone: load,
    });
    const pass = () => formModal({
      title: 'Ganti password', submitLabel: 'Simpan', body: html`<div class="stack">${input('pw-old', 'Password lama', 'password')}${input('pw-new', 'Password baru', 'password')}${input('pw-2', 'Ulangi password baru', 'password')}</div>`,
      run: async (p) => {
        const a = p.querySelector('#pw-old').value, b = p.querySelector('#pw-new').value;
        if (b !== p.querySelector('#pw-2').value) return { error: 'Pengulangan password tidak sama.' };
        return done(await changePassword(a, b), 'Password diganti.');
      },
    });
    root.addEventListener('click', (e) => {
      const k = e.target.closest('[data-pf]')?.dataset.pf; if (!k || !me) return;
      if (k === 'edit') edit(); else if (k === 'privacy') privacy(); else if (k === 'photo') upload(); else if (k === 'pass') pass();
      else formModal({ title: 'Hapus foto', submitLabel: 'Hapus', body: html`<p>Hapus foto profil?</p>`, run: async () => done(await call('profile.photo.delete'), 'Foto dihapus.'), onDone: load });
    }, { signal: ctx.signal });
    await load();
  },
};

export const direktori = {
  render: () => html`${pageHead({ crumbs: crumbsFor('Direktori'), title: 'Direktori' })}<div class="stack">
    <section class="card card--pad"><div class="form-grid form-grid--2">${input('d-q', 'Cari nama', 'search')}${field({ id: 'd-role', label: 'Peran', children: html`<select class="select" id="d-role"><option value="">Semua</option>${Object.entries(ROLE).map(([v, l]) => html`<option value="${v}">${l}</option>`)}</select>` })}</div></section>
    <div class="stack" data-region="people"></div></div>`,
  async mount(root, ctx) {
    let items = [], offset = 0, timer = null;
    const LIMIT = 30;
    const load = () => ctx.load(root.querySelector('[data-region="people"]'), async () => {
      const payload = { limit: LIMIT, offset }, q = root.querySelector('#d-q').value.trim(), role = root.querySelector('#d-role').value;
      if (q) payload.q = q;
      if (role) payload.role = role;
      const r = await get('directory.list', payload); items = r.items;
      if (!items.length) return html`<p class="muted">Tidak ada nama yang cocok.</p>`;
      return html`${items.map((p) => html`<article class="card card--pad"><div class="row row--between" style="gap:.5rem;flex-wrap:wrap"><b>${p.fullName}</b><button class="btn btn--sm" data-dir="view" data-id="${p.userId}">Lihat</button></div><p class="small muted">${p.roles.map((x) => ROLE[x] || x).join(', ')}${p.classOrUnit ? ` · ${p.classOrUnit}` : ''}</p></article>`)}
        ${r.total > LIMIT ? html`<div class="pager"><span>${offset + 1}–${offset + items.length} dari ${r.total}</span><div class="pager__btns"><button class="btn btn--sm" data-dir="prev" ${offset ? '' : 'disabled'}>Sebelumnya</button><button class="btn btn--sm" data-dir="next" ${offset + LIMIT < r.total ? '' : 'disabled'}>Berikutnya</button></div></div>` : ''}`;
    });
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-dir]'); if (!b) return;
      if (b.dataset.dir !== 'view') { offset += b.dataset.dir === 'next' ? LIMIT : -LIMIT; return load(); }
      const r = await call('profile.get', { userId: b.dataset.id }); if (!r.ok) return toast(r.error, { tone: 'bad' });
      sheet(r.data.profile.fullName, html`<div class="stack">${await photo(b.dataset.id)}${facts(r.data.profile)}</div>`);
    }, { signal: ctx.signal });
    const search = () => { clearTimeout(timer); timer = setTimeout(() => { offset = 0; load(); }, 350); };
    root.querySelector('#d-q').addEventListener('input', search);
    root.querySelector('#d-role').addEventListener('change', search);
    await load();
  },
};
