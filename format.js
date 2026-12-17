const LOCALE = 'id-ID';

export const rupiah = (n) => 'Rp ' + new Intl.NumberFormat(LOCALE).format(Math.round(n));
export const num = (n) => new Intl.NumberFormat(LOCALE).format(n);

export const fmtDate = (d, opts = { day: 'numeric', month: 'short', year: 'numeric' }) =>
  new Intl.DateTimeFormat(LOCALE, opts).format(d instanceof Date ? d : new Date(d));
export const fmtDay = (d) => fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = (d) => fmtDate(d, { day: 'numeric', month: 'short' });
export const fmtTime = (d) => new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit' }).format(d);

export const isoDate = (d) => {
  const x = d instanceof Date ? d : new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfDay = (d = new Date()) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

export const initials = (name) =>
  String(name || '?')
    .replace(/\b(H|Hj|Dr|Drs|Prof|Ust|Ustadz|Ustadzah|Bapak|Ibu)\.?\s/gi, '')
    .split(/[\s,]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

/** Warna avatar deterministik (hue hijau/biru/emas/terakota yang tetap kontras dengan teks putih). */
const AVATAR_COLORS = ['#0b6e5a', '#1f5fa8', '#8a5a00', '#a23b2a', '#5b4b9a', '#0c6a82', '#6b5a14', '#8c3f5f'];
export function avatarColor(seed) {
  let h = 0;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export const greeting = (d = new Date()) => {
  const h = d.getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 18) return 'Selamat sore';
  return 'Selamat malam';
};

export const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
