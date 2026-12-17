/**
 * SHIM motion — HANYA dipakai bila paket `motion` tidak terpasang (build tanpa jaringan).
 * Menyediakan animate(el, {properti: nilai | [dari, ke]}, {duration (detik), ease}) berbasis Web Animations API
 * dengan nilai kembali yang punya `.finished` (Promise), selaras dengan pemakaian di src/animation/index.js.
 */
const EASES = { easeOut: 'cubic-bezier(0,0,.2,1)', easeIn: 'cubic-bezier(.4,0,1,1)', easeInOut: 'cubic-bezier(.4,0,.2,1)', linear: 'linear' };

export function animate(el, keyframes, options = {}) {
  const keys = Object.keys(keyframes);
  const len = Math.max(...keys.map((k) => (Array.isArray(keyframes[k]) ? keyframes[k].length : 1)));
  const frames = [];
  for (let i = 0; i < len; i++) {
    const f = {};
    keys.forEach((k) => {
      const v = keyframes[k];
      if (Array.isArray(v)) f[k] = v[i]; else if (i === len - 1) f[k] = v;
    });
    frames.push(f);
  }
  // Nilai tunggal → animasikan dari keadaan saat ini.
  const hasSingle = keys.some((k) => !Array.isArray(keyframes[k]));
  const anim = el.animate(hasSingle ? [frames[frames.length - 1]] : frames, {
    duration: (options.duration ?? 0.3) * 1000,
    delay: (options.delay ?? 0) * 1000,
    easing: EASES[options.ease] || options.ease || EASES.easeOut,
    fill: 'forwards',
  });
  const finished = anim.finished.then(() => {
    try { anim.commitStyles(); } catch (_) { /* elemen tak terlihat */ }
    anim.cancel();
  }).catch(() => {});
  return { finished, then: (a, b) => finished.then(a, b), stop: () => anim.cancel(), __shim: true };
}
export default { animate };
