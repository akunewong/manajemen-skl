/**
 * Theme Manager — tema visual, mode warna, dan (via font/fonts.js) font dikelola TERPISAH.
 * Semua gaya berasal dari CSS custom properties di theme/tokens.css; komponen tidak ditulis ulang per tema.
 *
 * Atribut pada <html>:
 *   data-theme="glass|clay|neo"      tema visual
 *   data-mode-pref="light|dark|system"  pilihan pengguna
 *   data-mode="light|dark"           hasil resolusi (System mengikuti OS)
 *   data-font="inter|..."            font (lihat font/fonts.js)
 */
import { getJSON, setJSON } from '../utils/storage.js';
import { emit } from '../utils/events.js';

export const THEMES = Object.freeze([
  { id: 'glass', label: 'Glassmorphism', desc: 'Permukaan kaca transparan, bersih dan ringan.' },
  { id: 'clay',  label: 'Claymorphism',  desc: 'Bentuk lembut menggembung, hangat dan ramah.' },
  { id: 'neo',   label: 'Neomorphism',   desc: 'Relief timbul-tenggelam pada satu warna dasar.' },
]);
export const MODES = Object.freeze([
  { id: 'light',  label: 'Terang' },
  { id: 'dark',   label: 'Gelap' },
  { id: 'system', label: 'Sistem' },
]);

export const PREFS_KEY = 'sms.prefs.v1';
const DEFAULTS = { theme: 'glass', mode: 'system', font: 'inter' };
const root = document.documentElement;
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

let saved = sanitize(getJSON(PREFS_KEY, {}));
let current = { ...saved };

function sanitize(p) {
  const ok = (list, v, d) => (list.some((x) => x.id === v) ? v : d);
  return {
    theme: ok(THEMES, p.theme, DEFAULTS.theme),
    mode: ok(MODES, p.mode, DEFAULTS.mode),
    font: p.font || DEFAULTS.font,
  };
}

const resolveMode = (m) => (m === 'system' ? (mq && mq.matches ? 'dark' : 'light') : m);

function apply(p) {
  const mode = resolveMode(p.mode);
  root.setAttribute('data-theme', p.theme);
  root.setAttribute('data-mode-pref', p.mode);
  root.setAttribute('data-mode', mode);
  root.setAttribute('data-font', p.font);
  root.style.colorScheme = mode;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', mode === 'dark' ? '#0b1512' : '#0b6e5a');
}

export const getSaved = () => ({ ...saved });
export const getCurrent = () => ({ ...current });
export const isDirty = () => JSON.stringify(saved) !== JSON.stringify(current);

/** Terapkan sementara (pratinjau) tanpa menyimpan. */
export function preview(partial) {
  current = sanitize({ ...current, ...partial });
  apply(current);
  emit('prefs:preview', { current: { ...current }, dirty: isDirty() });
}

export function save() {
  saved = { ...current };
  setJSON(PREFS_KEY, saved);
  emit('prefs:saved', { saved: { ...saved } });
}

export function revert() {
  current = { ...saved };
  apply(current);
  emit('prefs:preview', { current: { ...current }, dirty: false });
}

/** Pintasan topbar: ganti mode lalu simpan langsung. */
export function setModeAndSave(mode) {
  preview({ mode });
  save();
}

export function initTheme() {
  apply(current);
  // Mode "Sistem" mengikuti OS secara langsung, tanpa reload.
  const onChange = () => { if (current.mode === 'system') apply(current); emit('prefs:system-change', {}); };
  mq && (mq.addEventListener ? mq.addEventListener('change', onChange) : mq.addListener(onChange));
}
