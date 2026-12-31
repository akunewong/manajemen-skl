/**
 * SHIM lenis — HANYA dipakai bila paket `lenis` tidak terpasang. Tidak menghaluskan scroll;
 * scroll native browser tetap dipakai. Menyediakan antarmuka minimal agar kode pemanggil tidak berubah.
 */
export default class Lenis {
  constructor() { this.isStopped = false; this.__shim = true; }
  raf() {}
  stop() { this.isStopped = true; }
  start() { this.isStopped = false; }
  scrollTo(target, opts = {}) {
    const y = typeof target === 'number' ? target : 0;
    window.scrollTo({ top: y, behavior: opts.immediate ? 'auto' : 'smooth' });
  }
  destroy() {}
}
