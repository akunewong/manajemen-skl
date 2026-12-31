/**
 * build.js — membundel src/ menjadi satu dist/index.html (esbuild).
 *
 *   node build.js            build sekali
 *   node build.js --strict   gagal bila gsap/motion/lenis tidak terpasang (untuk produksi)
 *   node build.js --watch    build ulang saat file berubah + server lokal
 *   node build.js --serve    server lokal untuk dist/ saja (preview)
 *
 * Pustaka animasi (gsap, motion, lenis):
 *   - Bila terpasang di node_modules → dibundel (perilaku produksi).
 *   - Bila TIDAK terpasang → dialihkan ke shim ringan di src/animation/shims/
 *     (hanya untuk lingkungan tanpa jaringan). Build memberi peringatan jelas.
 *     Gunakan `npm run build:prod` agar build gagal jika shim akan terpakai.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const esbuild = require('esbuild');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const args = new Set(process.argv.slice(2));
const STRICT = args.has('--strict');
const WATCH = args.has('--watch');
const SERVE = args.has('--serve');
// URL Web App Apps Script: --api=https://script.google.com/macros/s/.../exec atau env API_URL. Kosong = mode DEMO (data contoh, tanpa login).
const API_URL = ((process.argv.find((a) => a.startsWith('--api=')) || '').slice(6) || process.env.API_URL || '').trim();
if (API_URL && !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(API_URL)) { console.error('API_URL tidak valid: harus berbentuk https://script.google.com/macros/s/<ID>/exec'); process.exit(1); }

function resolveLibs() {
  const alias = {};
  const real = [];
  const shimmed = [];
  for (const pkg of ['gsap', 'motion', 'lenis']) {
    try {
      require.resolve(pkg + '/package.json', { paths: [ROOT] });
      real.push(pkg);
    } catch (_) {
      try {
        require.resolve(pkg, { paths: [ROOT] });
        real.push(pkg);
      } catch (__) {
        alias[pkg] = path.join(SRC, 'animation', 'shims', pkg + '.js');
        shimmed.push(pkg);
      }
    }
  }
  return { alias, real, shimmed };
}

async function bundle() {
  const t0 = Date.now();
  const { alias, real, shimmed } = resolveLibs();
  if (shimmed.length) {
    const msg = `Pustaka tidak terpasang: ${shimmed.join(', ')} → memakai SHIM lokal (bukan pustaka asli).`;
    if (STRICT) {
      console.error('✖ ' + msg + '\n  Jalankan `npm install` lalu `npm run build:prod`.');
      process.exit(1);
    }
    console.warn('⚠ ' + msg + '\n  Jalankan `npm install` agar GSAP/Motion/Lenis asli ikut dibundel.');
  }

  const result = await esbuild.build({
    entryPoints: [path.join(SRC, 'main.js')],
    bundle: true,
    minify: !WATCH,
    sourcemap: false,
    format: 'iife',
    target: 'es2020',
    outdir: 'out',
    write: false,
    alias,
    legalComments: 'none',
    logLevel: 'silent',
    define: {
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __API_URL__: JSON.stringify(API_URL),
      __ANIM_LIBS__: JSON.stringify({ real, shimmed }),
    },
    loader: { '.css': 'css' },
  });

  let js = '';
  let css = '';
  for (const f of result.outputFiles) {
    if (f.path.endsWith('.js')) js = f.text;
    else if (f.path.endsWith('.css')) css = f.text;
  }
  // Cegah penutupan tag <script>/<style> yang tidak disengaja di dalam bundel.
  js = js.replace(/<\/script/gi, '<\\/script');
  css = css.replace(/<\/style/gi, '<\\/style');

  const tpl = fs.readFileSync(path.join(SRC, 'index.template.html'), 'utf8');
  const out = tpl.replace('/*__INLINE_CSS__*/', () => css).replace('/*__INLINE_JS__*/', () => js);
  if (out.includes('__INLINE_')) throw new Error('Placeholder template tidak terganti.');

  fs.mkdirSync(DIST, { recursive: true });
  fs.writeFileSync(path.join(DIST, 'index.html'), out);
  const kb = (n) => (n / 1024).toFixed(1) + ' KB';
  console.log(`✔ dist/index.html  ${kb(Buffer.byteLength(out))}  (JS ${kb(js.length)}, CSS ${kb(css.length)})  ${Date.now() - t0} ms`);
  return { real, shimmed };
}

function serve(port = 4173) {
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/' || !path.extname(p)) p = '/index.html'; // SPA fallback
    const file = path.join(DIST, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
    if (!file.startsWith(DIST) || !fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  server.listen(port, () => console.log(`→ http://localhost:${port}`));
  return server;
}

(async () => {
  try {
    if (SERVE) {
      if (!fs.existsSync(path.join(DIST, 'index.html'))) await bundle();
      return serve();
    }
    await bundle();
    if (WATCH) {
      serve(5173);
      let timer;
      fs.watch(SRC, { recursive: true }, () => {
        clearTimeout(timer);
        timer = setTimeout(() => bundle().catch((e) => console.error(e.message)), 120);
      });
      console.log('Memantau perubahan di src/ … (refresh browser setelah build ulang)');
    }
  } catch (e) {
    console.error('✖ Build gagal:\n' + (e.errors ? e.errors.map((x) => `${x.location?.file}:${x.location?.line} ${x.text}`).join('\n') : e.stack || e));
    process.exit(1);
  }
})();
