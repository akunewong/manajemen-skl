/**
 * SHIM gsap — HANYA dipakai bila paket `gsap` tidak terpasang (build tanpa jaringan).
 * Mengimplementasikan sebagian kecil API yang dipakai src/animation/index.js:
 *   gsap.timeline(), tl.fromTo(), gsap.fromTo(), gsap.to(objek, {prop, duration, ease, onUpdate}), gsap.killTweensOf()
 * Berbasis Web Animations API. Bukan pengganti GSAP penuh. Produksi memakai `npm install` + `npm run build:prod`.
 */
const EASE = {
  'power1.out': 'cubic-bezier(.25,.46,.45,.94)',
  'power2.out': 'cubic-bezier(.22,.61,.36,1)',
  'power3.out': 'cubic-bezier(.16,1,.3,1)',
  'power2.inOut': 'cubic-bezier(.65,0,.35,1)',
  none: 'linear',
};
const easeFn = (name) => (t) => (name === 'none' ? t : 1 - Math.pow(1 - t, 3));

const toList = (t) => (typeof t === 'string' ? Array.from(document.querySelectorAll(t)) : t instanceof Element ? [t] : Array.from(t || []));

function frame(v) {
  const o = {};
  if (v.opacity != null) o.opacity = v.opacity;
  const tf = [];
  if (v.x != null || v.y != null) tf.push(`translate(${v.x ?? 0}px, ${v.y ?? 0}px)`);
  if (v.scale != null) tf.push(`scale(${v.scale})`);
  if (v.scaleY != null) tf.push(`scaleY(${v.scaleY})`);
  if (v.scaleX != null) tf.push(`scaleX(${v.scaleX})`);
  if (tf.length) o.transform = tf.join(' ');
  return o;
}

function fromTo(targets, from, to, startAt = 0) {
  const els = toList(targets);
  const dur = (to.duration ?? 0.5) * 1000;
  const stagger = (typeof to.stagger === 'number' ? to.stagger : to.stagger?.each || 0) * 1000;
  const clear = String(to.clearProps || '').split(',').map((s) => s.trim()).filter(Boolean);
  const anims = els.map((el, i) => {
    const a = el.animate([frame(from), frame(to)], {
      duration: dur, delay: startAt * 1000 + (to.delay || 0) * 1000 + i * stagger,
      easing: EASE[to.ease] || EASE['power2.out'], fill: 'both',
    });
    a.onfinish = () => {
      const f = frame(to);
      if (clear.includes('all')) { el.style.removeProperty('opacity'); el.style.removeProperty('transform'); }
      else {
        if (f.opacity != null && !clear.includes('opacity')) el.style.opacity = f.opacity;
        if (f.transform && !clear.includes('transform')) el.style.transform = f.transform;
        clear.forEach((p) => el.style.removeProperty(p));
      }
      a.cancel();
    };
    return a;
  });
  if (to.onComplete && anims.length) anims[anims.length - 1].addEventListener('finish', to.onComplete);
  return { end: startAt + (to.delay || 0) + (dur + stagger * Math.max(0, els.length - 1)) / 1000, anims };
}

function tweenObject(obj, to) {
  const keys = Object.keys(to).filter((k) => typeof to[k] === 'number' && !['duration', 'delay'].includes(k));
  const start = Object.fromEntries(keys.map((k) => [k, obj[k] ?? 0]));
  const dur = (to.duration ?? 0.6) * 1000;
  const ez = easeFn(to.ease);
  const t0 = performance.now() + (to.delay || 0) * 1000;
  const tick = (now) => {
    const p = Math.min(1, Math.max(0, (now - t0) / dur));
    keys.forEach((k) => { obj[k] = start[k] + (to[k] - start[k]) * ez(p); });
    to.onUpdate && to.onUpdate();
    if (p < 1) requestAnimationFrame(tick); else to.onComplete && to.onComplete();
  };
  requestAnimationFrame(tick);
}

function timeline(opts = {}) {
  const defaults = opts.defaults || {};
  let cursor = 0;
  let lastStart = 0;
  const resolve = (pos) => {
    if (pos == null) return cursor;
    if (typeof pos === 'number') return pos;
    if (pos === '<') return lastStart;
    const m = /^([+-])=([\d.]+)$/.exec(pos);
    return m ? cursor + (m[1] === '+' ? 1 : -1) * parseFloat(m[2]) : cursor;
  };
  const tl = {
    fromTo(targets, from, to, pos) {
      const start = resolve(pos);
      const r = fromTo(targets, from, { ...defaults, ...to }, start);
      lastStart = start;
      cursor = Math.max(cursor, r.end);
      return tl;
    },
    to(targets, to, pos) {
      const start = resolve(pos);
      if (targets instanceof Element || typeof targets === 'string' || NodeList.prototype.isPrototypeOf(targets)) {
        const r = fromTo(targets, {}, { ...defaults, ...to }, start); cursor = Math.max(cursor, r.end);
      } else tweenObject(targets, { ...defaults, ...to });
      lastStart = start;
      return tl;
    },
    kill() {},
  };
  return tl;
}

export const gsap = {
  timeline,
  fromTo: (t, f, to) => fromTo(t, f, to, 0),
  to: (t, to) => (t instanceof Element || typeof t === 'string' ? fromTo(t, {}, to, 0) : tweenObject(t, to)),
  set: (t, v) => toList(t).forEach((el) => Object.assign(el.style, frame(v))),
  killTweensOf: () => {},
  __shim: true,
};
export default gsap;
