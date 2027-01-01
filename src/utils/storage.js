/** localStorage aman: tidak pernah melempar error (mode privat, diblokir, dsb.). */
const mem = new Map();

export function getJSON(key, fallback = null) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? (mem.has(key) ? mem.get(key) : fallback) : JSON.parse(v);
  } catch (_) {
    return mem.has(key) ? mem.get(key) : fallback;
  }
}

export function setJSON(key, value) {
  mem.set(key, value);
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
}

export function remove(key) {
  mem.delete(key);
  try { localStorage.removeItem(key); } catch (_) { /* abaikan */ }
}
