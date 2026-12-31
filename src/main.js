import './theme/tokens.css';
import './theme/base.css';
import './layout/layout.css';
import './components/components.css';
import './pages/pages.css';

import { initTheme } from './theme/themes.js';
import { loadFont } from './font/fonts.js';
import { getSaved } from './theme/themes.js';
import { initScroll, initPressFeedback } from './animation/index.js';
import { initActions } from './components/actions.js';
import { buildShell } from './layout/shell.js';
import { startRouter, navigate, rerender, currentRoute } from './router/router.js';
import { canAccess } from './permission/access.js';
import { getRole } from './auth/identity.js';
import { IS_DEMO } from './config/app.js';
import { restore, isAuthenticated, mustChangePassword } from './auth/session.js';
import { showLogin, showChange } from './auth/loginView.js';
import { on } from './utils/events.js';
import './pages/index.js';

initTheme();
loadFont(getSaved().font);
initActions();
initPressFeedback();
function boot() {
  const main = buildShell();
  initScroll();
  startRouter(main);
}

// Ganti role demo (hanya mode DEMO): tetap di halaman bila boleh diakses, jika tidak kembali ke Dashboard.
on('role:change', () => {
  if (canAccess(getRole(), currentRoute().id)) rerender(); else navigate('#/dashboard');
});

// Mode API: wajib login. Sesi dipulihkan dari sessionStorage (token divalidasi ke server); kedaluwarsa/keluar → kembali ke layar masuk.
if (IS_DEMO) boot();
else {
  const root = document.getElementById('app');
  const start = async () => {
    if (!isAuthenticated()) await restore();
    if (!isAuthenticated()) showLogin(root, () => boot());
    else if (mustChangePassword()) showChange(root, () => boot());
    else boot();
  };
  on('session:change', (d) => { if (d && d.authenticated === false) { location.hash = ''; location.reload(); } });
  start();
}
