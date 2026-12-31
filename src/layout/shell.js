/** Shell aplikasi: sidebar desktop (collapse), drawer mobile, topbar, role switcher DEMO. */
import { html, setHTML, $, $$ } from '../utils/dom.js';
import { icon } from '../components/icons.js';
import { avatar } from '../components/ui.js';
import { openMenu } from '../components/menu.js';
import { toast } from '../components/toast.js';
import { SCHOOL, ROLES, ROLE_ORDER, PAGES, labelFor } from '../config/app.js';
import { getRole, getUserId, setRole, getMe } from '../auth/identity.js';
import { IS_DEMO } from '../config/app.js';
import { logout } from '../auth/session.js';
import { pagesFor } from '../permission/access.js';
import { personById } from '../api/demo-data.js';
import { getSaved, setModeAndSave, MODES } from '../theme/themes.js';
import { lockScroll, unlockScroll } from '../animation/index.js';
import { getJSON, setJSON } from '../utils/storage.js';
import { on } from '../utils/events.js';
import { currentRoute } from '../router/router.js';

const UI_KEY = 'sms.ui.v1';
let app;

const modeIcon = (m) => (m === 'dark' ? 'moon' : m === 'light' ? 'sun' : 'monitor');

function navHTML() {
  const role = getRole();
  const groups = [];
  pagesFor(role).forEach((p) => {
    let g = groups.find((x) => x.name === p.group);
    if (!g) groups.push((g = { name: p.group, items: [] }));
    g.items.push(p);
  });
  return html`${groups.map((g) => html`<div class="nav__group"><div class="nav__label">${g.name}</div>
    ${g.items.map((p) => html`<a class="nav__item" href="#/${p.id}" data-nav="${p.id}" title="${labelFor(p.id, role)}">${icon(p.icon, 20)}<span class="nav__text">${labelFor(p.id, role)}</span></a>`)}</div>`)}`;
}

function meNow() { return IS_DEMO ? personById(getUserId()) : (getMe() || { id: '', name: '?' }); }
function topbarUser() {
  const me = meNow();
  return html`${avatar(me, 'sm')}`;
}

export function buildShell() {
  app = $('#app');
  const ui = getJSON(UI_KEY, {});
  app.dataset.collapsed = ui.collapsed ? 'true' : 'false';
  app.dataset.drawer = 'closed';
  setHTML(app, html`
    <div class="scrim" data-scrim></div>
    <aside class="sidebar" id="sidebar" aria-label="Navigasi utama">
      <div class="sidebar__head">
        <a class="brand" href="#/dashboard" aria-label="${SCHOOL.name} — ke Dashboard">
          <span class="brand__logo">${icon('school', 20)}</span>
          <span class="brand__text"><span class="brand__name">${SCHOOL.name}</span><span class="brand__sub">${SCHOOL.appName}</span></span>
        </a>
        <button class="icon-btn sidebar__close" type="button" data-drawer-close aria-label="Tutup menu">${icon('x', 20)}</button>
      </div>
      <nav class="nav" id="nav" aria-label="Menu" data-lenis-prevent>${navHTML()}</nav>
      <div class="sidebar__foot">
        <span class="chip chip--demo collapse-hide" title="Data fiktif, bukan sistem keamanan">MODE DEMO • TAHAP 1</span>
        <button class="btn btn--ghost btn--sm sidebar__collapse" type="button" id="collapse-btn" aria-pressed="${ui.collapsed ? 'true' : 'false'}" aria-label="Ciutkan sidebar">${icon('panelLeft', 18)}<span class="collapse-hide">Ciutkan</span></button>
      </div>
    </aside>
    <div class="main" id="main-col">
      <header class="topbar">
        <button class="icon-btn menu-btn" type="button" id="menu-btn" aria-label="Buka menu" aria-controls="sidebar" aria-expanded="false">${icon('menu', 22)}</button>
        <div class="topbar__spacer"></div>
        <button class="btn btn--sm topbar__demo" type="button" id="role-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Ganti role demo">
          <span class="chip chip--demo">DEMO</span><span class="truncate" id="role-label"></span>${icon('chevronDown', 16)}
        </button>
        <button class="icon-btn" type="button" id="mode-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Mode warna"></button>
        <button class="icon-btn" type="button" id="user-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Menu pengguna"></button>
      </header>
      <main id="main" class="content" tabindex="-1" data-ready="false"></main>
    </div>`);
  refreshTopbar();
  bind();
  return $('#main');
}

function refreshTopbar() {
  const role = getRole();
  $('#role-label').textContent = ROLES[role].label;
  if (!IS_DEMO) $('#role-btn').setAttribute('hidden', '');
  setHTML($('#mode-btn'), icon(modeIcon(getSaved().mode), 20));
  setHTML($('#user-btn'), topbarUser());
}

function refreshNav() {
  setHTML($('#nav'), navHTML());
  markCurrent();
}

function markCurrent() {
  const id = currentRoute().id;
  $$('.nav__item', app).forEach((a) => (a.dataset.nav === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
}

/* ---------- Drawer (mobile) ---------- */
function openDrawer() {
  if (app.dataset.drawer === 'open') return;
  app.dataset.drawer = 'open';
  $('#menu-btn').setAttribute('aria-expanded', 'true');
  $('#main-col').inert = true;
  lockScroll();
  setTimeout(() => $('[data-drawer-close]')?.focus(), 30);
}
export function closeDrawer(restore = true) {
  if (app.dataset.drawer !== 'open') return;
  app.dataset.drawer = 'closed';
  $('#menu-btn').setAttribute('aria-expanded', 'false');
  $('#main-col').inert = false;
  unlockScroll();
  restore && $('#menu-btn')?.focus();
}

function bind() {
  $('#menu-btn').addEventListener('click', openDrawer);
  $('[data-scrim]').addEventListener('click', () => closeDrawer());
  $('[data-drawer-close]').addEventListener('click', () => closeDrawer());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDrawer(); });
  $('#nav').addEventListener('click', (e) => { if (e.target.closest('a')) closeDrawer(false); });
  matchMedia('(min-width: 1024px)').addEventListener('change', (e) => { if (e.matches) closeDrawer(false); });

  $('#collapse-btn').addEventListener('click', (e) => {
    const next = app.dataset.collapsed !== 'true';
    app.dataset.collapsed = String(next);
    e.currentTarget.setAttribute('aria-pressed', String(next));
    e.currentTarget.setAttribute('aria-label', next ? 'Perluas sidebar' : 'Ciutkan sidebar');
    setJSON(UI_KEY, { ...getJSON(UI_KEY, {}), collapsed: next });
  });

  $('#role-btn').addEventListener('click', (e) => openMenu(e.currentTarget, {
    title: 'Role DEMO — bukan keamanan', label: 'Pilih role demo',
    items: ROLE_ORDER.map((r) => ({ label: ROLES[r].label, sub: ROLES[r].hint, checked: r === getRole(), onSelect: () => { setRole(r); toast(`Tampilan demo sebagai ${ROLES[r].label}.`, { tone: 'info' }); } })),
  }));
  $('#mode-btn').addEventListener('click', (e) => openMenu(e.currentTarget, {
    title: 'Mode warna', label: 'Mode warna',
    items: MODES.map((m) => ({ label: m.label, icon: modeIcon(m.id), checked: m.id === getSaved().mode, onSelect: () => { setModeAndSave(m.id); refreshTopbar(); } })),
  }));
  $('#user-btn').addEventListener('click', (e) => {
    const me = meNow();
    openMenu(e.currentTarget, {
      title: me.name, label: 'Menu pengguna',
      items: [
        { label: 'Profil saya', icon: 'user', href: '#/profil' },
        { label: 'Pengaturan tampilan', icon: 'settings', href: '#/pengaturan' },
        { sep: true },
        IS_DEMO ? { label: 'Keluar (demo)', icon: 'logout', onSelect: () => toast('Mode demo tidak memiliki sesi. Build dengan --api untuk memakai login sungguhan.', { tone: 'info' }) } : { label: 'Keluar', icon: 'logout', onSelect: () => { logout(); } },
      ],
    });
  });

  on('role:change', () => { refreshTopbar(); refreshNav(); });
  on('route:change', () => { markCurrent(); refreshTopbar(); });
  on('prefs:saved', refreshTopbar);
}

export { PAGES };
