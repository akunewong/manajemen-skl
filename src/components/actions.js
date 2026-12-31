/** Delegasi klik global: elemen dengan data-action="nama" memanggil handler terdaftar. */
const registry = new Map();
export const registerAction = (name, fn) => registry.set(name, fn);
export const registerActions = (obj) => Object.entries(obj).forEach(([k, v]) => registry.set(k, v));

export function initActions() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest && e.target.closest('[data-action]');
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    const fn = registry.get(el.dataset.action);
    if (fn) { if (el.tagName !== 'A') e.preventDefault(); fn(el, e); }
  });
}
