/**
 * Router hash (#/halaman/param) — cocok untuk hosting statis Cloudflare Pages tanpa aturan rewrite.
 * Halaman = { render(ctx) → HTML sinkron (kerangka + region), mount(root, ctx) → isi region secara async }.
 * ctx.load(region, fn) menampilkan skeleton lalu mengisi region; data-ready="true" pada #main bila semua selesai.
 */
import { setHTML, html } from '../utils/dom.js';
import { getRole, getUserId } from '../auth/identity.js';
import { canAccess } from '../permission/access.js';
import { pageIn, scrollTop } from '../animation/index.js';
import { skeletonPage, emptyState, pageHead } from '../components/ui.js';
import { labelFor, SCHOOL } from '../config/app.js';
import { emit } from '../utils/events.js';
import { icon } from '../components/icons.js';

const pages = new Map();
let outlet = null;
let token = 0;
let life = null; // dibatalkan tiap pindah halaman: melepas listener yang dipasang di #main (elemen permanen)
let current = { id: 'dashboard', params: [] };

export const registerPage = (id, mod) => pages.set(id, mod);
export const currentRoute = () => current;
export const navigate = (hash) => { if (location.hash === hash) render(); else location.hash = hash; };

export function parseHash() {
  const h = (location.hash || '#/dashboard').replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const [id, ...params] = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { id: id || 'dashboard', params, query: Object.fromEntries(new URLSearchParams(qs || '')) };
}

function makeCtx(my, route) {
  const role = getRole();
  life?.abort();
  life = new AbortController();
  const ctx = {
    signal: life.signal,
    role, userId: getUserId(), params: route.params, query: route.query, pending: 0,
    stale: () => my !== token,
    async load(region, fn, { skeleton } = {}) {
      if (!region) return;
      ctx.pending++;
      setHTML(region, skeleton || skeletonPage());
      try {
        const out = await fn();
        if (ctx.stale()) return;
        setHTML(region, out);
        pageIn(region);
      } catch (e) {
        if (ctx.stale()) return;
        setHTML(region, emptyState({ icon: 'alert', title: 'Data tidak dapat dimuat', text: e.message || 'Terjadi kesalahan.' }));
      } finally {
        if (!ctx.stale() && --ctx.pending <= 0) outlet.dataset.ready = 'true';
      }
    },
  };
  return ctx;
}

export async function render() {
  const my = ++token;
  const route = parseHash();
  const role = getRole();
  const mod = pages.get(route.id);
  outlet.dataset.ready = 'false';
  outlet.dataset.route = route.id;
  let id = route.id;
  let content;
  const ctx = makeCtx(my, route);

  if (!mod) {
    id = 'notfound';
    content = html`${pageHead({ crumbs: [{ label: 'Beranda', href: '#/dashboard' }, { label: 'Tidak ditemukan' }], title: 'Halaman tidak ditemukan' })}${emptyState({ icon: 'search', title: 'Halaman tidak tersedia', text: 'Alamat yang dibuka tidak dikenal.', action: html`<a class="btn btn--primary" href="#/dashboard">Kembali ke Dashboard</a>` })}`;
  } else if (!canAccess(role, route.id)) {
    content = html`${pageHead({ crumbs: [{ label: 'Beranda', href: '#/dashboard' }, { label: 'Tanpa akses' }], title: 'Tanpa akses' })}${emptyState({ icon: 'lock', title: 'Menu ini tidak tersedia untuk role Anda', text: 'Pada demo ini visibilitas menu hanya simulasi tampilan. Pada sistem sungguhan, backend menolak akses tanpa permission.', action: html`<a class="btn btn--primary" href="#/dashboard">Kembali ke Dashboard</a>` })}`;
  } else {
    content = mod.render(ctx);
  }

  setHTML(outlet, content);
  current = { id: route.id, params: route.params };
  document.title = `${mod ? labelFor(route.id, role) : 'Tidak ditemukan'} — ${SCHOOL.name}`;
  emit('route:change', current);
  scrollTop();
  if (mod && canAccess(role, route.id)) {
    pageIn(outlet);
    try { await mod.mount?.(outlet, ctx); } catch (e) { console.error(e); }
  }
  if (!ctx.stale() && ctx.pending <= 0) outlet.dataset.ready = 'true';
  void icon; // (impor dipertahankan untuk pesan error halaman)
}

export function startRouter(mainEl) {
  outlet = mainEl;
  window.addEventListener('hashchange', render);
  render();
}
export const rerender = () => render();
