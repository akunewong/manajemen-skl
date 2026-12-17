/**
 * Animation Manager — satu-satunya tempat yang mengimpor GSAP, Motion, dan Lenis.
 *
 * PEMBAGIAN KEPEMILIKAN (agar tidak ada dua pustaka mengontrol properti yang sama pada elemen yang sama):
 *   GSAP   → transisi halaman (opacity + translateY pada [data-anim] di #outlet), batang grafik (scaleY), hitung-naik angka.
 *   Motion → micro-interaction: dropdown, modal, toast, efek tekan tombol (transform pada .btn / [data-press]).
 *   Lenis  → smooth scroll pada window (dihentikan saat modal/drawer terbuka; area [data-lenis-prevent] memakai scroll native).
 *   CSS    → drawer sidebar & lebar sidebar (transition CSS biasa, tidak disentuh pustaka).
 * .btn TIDAK memiliki transform di CSS; hanya Motion yang mengatur transform tombol.
 *
 * Semua animasi dimatikan bila prefers-reduced-motion: reduce.
 */
import { gsap } from 'gsap';
import { animate } from 'motion';
import Lenis from 'lenis';
import { prefersReducedMotion } from '../utils/dom.js';

let lenis = null;
let rafId = 0;
let stopCount = 0;

const done = (ctrl) => (ctrl && ctrl.finished ? ctrl.finished : Promise.resolve(ctrl));

/* ------------------------------------------------------------------ Lenis */
export function initScroll() {
  if (prefersReducedMotion() || lenis) return;
  // Layar sentuh memakai scroll native (lebih responsif & hemat baterai di ponsel).
  if (matchMedia('(pointer: coarse)').matches) return;
  lenis = new Lenis({ duration: 1.0, smoothWheel: true, wheelMultiplier: 0.9, prevent: (node) => node.closest && node.closest('[data-lenis-prevent]') });
  const loop = (t) => { lenis.raf(t); rafId = requestAnimationFrame(loop); };
  rafId = requestAnimationFrame(loop);
}

export function lockScroll() {
  stopCount++;
  document.documentElement.classList.add('is-scroll-locked');
  lenis && lenis.stop();
}
export function unlockScroll() {
  stopCount = Math.max(0, stopCount - 1);
  if (stopCount === 0) {
    document.documentElement.classList.remove('is-scroll-locked');
    lenis && lenis.start();
  }
}
export function scrollTop() {
  if (lenis && typeof lenis.scrollTo === 'function' && !lenis.__shim) lenis.scrollTo(0, { immediate: true });
  else window.scrollTo(0, 0);
}
export function destroyScroll() {
  cancelAnimationFrame(rafId);
  lenis && lenis.destroy();
  lenis = null;
}

/* ------------------------------------------------------------------ GSAP: halaman */
export function pageIn(root) {
  if (!root) return;
  const items = root.querySelectorAll('[data-anim]');
  // Angka selalu diisi (pada reduced-motion langsung ke nilai akhir); animasi gerak dilewati.
  if (prefersReducedMotion() || !items.length) { root.querySelectorAll('[data-count]').forEach((el) => countUp(el)); return; }
  const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
  tl.fromTo(items, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.32, stagger: 0.04, clearProps: 'opacity,transform' });
  const bars = root.querySelectorAll('[data-bar]');
  if (bars.length) tl.fromTo(bars, { scaleY: 0 }, { scaleY: 1, duration: 0.5, stagger: 0.05, clearProps: 'transform' }, 0.12);
  const lines = root.querySelectorAll('[data-hbar]');
  if (lines.length) tl.fromTo(lines, { scaleX: 0 }, { scaleX: 1, duration: 0.5, stagger: 0.05, clearProps: 'transform' }, 0.12);
  root.querySelectorAll('[data-count]').forEach((el) => countUp(el));
}

export function countUp(el) {
  const target = parseFloat(el.dataset.count);
  if (!isFinite(target)) return;
  const decimals = Number(el.dataset.decimals || 0);
  const prefix = el.dataset.prefix || '';
  const suffix = el.dataset.suffix || '';
  const fmt = (v) => prefix + new Intl.NumberFormat('id-ID', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(v) + suffix;
  if (prefersReducedMotion()) { el.textContent = fmt(target); return; }
  const o = { v: 0 };
  gsap.to(o, { v: target, duration: 0.8, ease: 'power2.out', onUpdate: () => { el.textContent = fmt(o.v); }, onComplete: () => { el.textContent = fmt(target); } });
}

/* ------------------------------------------------------------------ Motion: micro-interaction */
export function menuIn(el) {
  if (prefersReducedMotion() || !el) return;
  animate(el, { opacity: [0, 1], transform: ['translateY(-6px) scale(0.98)', 'translateY(0px) scale(1)'] }, { duration: 0.16, ease: 'easeOut' });
}

export function dialogIn(panel) {
  if (prefersReducedMotion() || !panel) return;
  const sheet = matchMedia('(max-width: 640px)').matches;
  animate(panel, { opacity: [0, 1], transform: [sheet ? 'translateY(24px)' : 'translateY(12px) scale(0.98)', 'translateY(0px) scale(1)'] }, { duration: 0.22, ease: 'easeOut' });
}
export function dialogOut(panel) {
  if (prefersReducedMotion() || !panel) return Promise.resolve();
  return done(animate(panel, { opacity: [1, 0], transform: ['translateY(0px)', 'translateY(8px)'] }, { duration: 0.14, ease: 'easeIn' }));
}

export function toastIn(el) {
  if (prefersReducedMotion() || !el) return;
  animate(el, { opacity: [0, 1], transform: ['translateY(10px)', 'translateY(0px)'] }, { duration: 0.2, ease: 'easeOut' });
}
export function toastOut(el) {
  if (prefersReducedMotion() || !el) return Promise.resolve();
  return done(animate(el, { opacity: [1, 0], transform: ['translateY(0px)', 'translateY(6px)'] }, { duration: 0.15, ease: 'easeIn' }));
}

/** Efek tekan untuk tombol/chip (delegasi tunggal). */
export function initPressFeedback() {
  if (prefersReducedMotion()) return;
  const sel = '.btn, .chip-btn, .icon-btn, [data-press]';
  let active = null;
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest && e.target.closest(sel);
    if (!el || el.disabled) return;
    active = el;
    animate(el, { transform: 'scale(0.97)' }, { duration: 0.08, ease: 'easeOut' });
  }, { passive: true });
  const release = () => {
    if (!active) return;
    const el = active; active = null;
    animate(el, { transform: 'scale(1)' }, { duration: 0.14, ease: 'easeOut' });
  };
  document.addEventListener('pointerup', release, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  document.addEventListener('pointerleave', release, { passive: true });
}

/** Pustaka mana yang asli/shim (diisi oleh build.js). */
export const animLibs = () => (typeof __ANIM_LIBS__ !== 'undefined' ? __ANIM_LIBS__ : { real: [], shimmed: [] });
