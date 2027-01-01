/**
 * Font Manager — lima pilihan font, dimuat dari Google Fonts SECARA LAZY (hanya yang dipilih/dipratinjau).
 * Fallback: setiap font punya tumpukan fallback sistem (lihat theme/tokens.css, atribut data-font),
 * sehingga tampilan tetap baik bila koneksi gagal atau CDN diblokir. font-display=swap mencegah teks tak terlihat.
 */
export const FONTS = Object.freeze([
  { id: 'inter',  label: 'Inter',             family: 'Inter',             css: 'Inter:wght@400;500;600;700' },
  { id: 'jakarta', label: 'Plus Jakarta Sans', family: 'Plus Jakarta Sans', css: 'Plus+Jakarta+Sans:wght@400;500;600;700' },
  { id: 'manrope', label: 'Manrope',          family: 'Manrope',           css: 'Manrope:wght@400;500;600;700' },
  { id: 'dmsans', label: 'DM Sans',           family: 'DM Sans',           css: 'DM+Sans:wght@400;500;600;700' },
  { id: 'nunito', label: 'Nunito Sans',       family: 'Nunito Sans',       css: 'Nunito+Sans:wght@400;600;700' },
]);

const loaded = new Set();

export function loadFont(id) {
  const f = FONTS.find((x) => x.id === id);
  if (!f || loaded.has(id)) return;
  loaded.add(id);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap`;
  link.dataset.font = id;
  // Kegagalan memuat tidak menimbulkan error: fallback sistem tetap dipakai.
  link.onerror = () => { loaded.delete(id); link.remove(); };
  document.head.appendChild(link);
}

export const loadAllForPreview = () => FONTS.forEach((f) => loadFont(f.id));
