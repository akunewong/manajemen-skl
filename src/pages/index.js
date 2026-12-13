/** Registri halaman. Setiap modul: { render(ctx), mount?(root, ctx) }. Semua diimpor statis agar tetap satu bundel. */
import { registerPage } from '../router/router.js';
import dashboard from './dashboard.js';
import masterData from './master-data.js';
import absensi from './absensi.js';
import tugas from './tugas.js';
import nilai from './nilai.js';
import keuangan from './keuangan.js';
import { dokumen, pengumuman, agenda } from './konten.js';
import direktori from './direktori.js';
import profil from './profil.js';
import pengaturan from './pengaturan.js';
import sistem from './sistem.js';

registerPage('dashboard', dashboard);
registerPage('master-data', masterData);
registerPage('absensi', absensi);
registerPage('tugas', tugas);
registerPage('nilai', nilai);
registerPage('keuangan', keuangan);
registerPage('dokumen', dokumen);
registerPage('pengumuman', pengumuman);
registerPage('agenda', agenda);
registerPage('direktori', direktori);
registerPage('profil', profil);
registerPage('pengaturan', pengaturan);
registerPage('sistem', sistem);
