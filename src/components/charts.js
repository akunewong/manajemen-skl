/** Grafik demo ringan (HTML/SVG) — tanpa pustaka grafik; responsif dan membaca token warna. */
import { html, raw } from '../utils/dom.js';

/** Batang vertikal. min/max mengatur rentang sumbu; nilai ditulis di atas batang agar tidak bergantung warna saja. */
export function barChart(data, { min = 0, max = 100, unit = '%', label = 'Grafik batang', height = 10 } = {}) {
  return html`<div class="bars" role="img" aria-label="${label}: ${data.map((d) => `${d.label} ${d.value}${unit}`).join(', ')}" style="--h:${height}rem">
    ${data.map((d) => {
      const pct = Math.max(4, ((d.value - min) / (max - min)) * 100);
      return html`<div class="bars__col"><span class="bars__val num">${d.value.toFixed(1).replace('.', ',')}</span><div class="bars__track"><div class="bars__bar" data-bar style="height:${pct}%"></div></div><span class="bars__lbl">${d.label}</span></div>`;
    })}
  </div><p class="xs muted bars__note">Sumbu dimulai dari ${min}${unit} agar selisih terlihat.</p>`;
}

/** Batang horizontal untuk perbandingan antar kelas. */
export function hBars(data, { max = 100, unit = '%', label = 'Perbandingan' } = {}) {
  return html`<ul class="hbars" aria-label="${label}">${data.map((d) => html`<li><span class="hbars__lbl">${d.label}</span><span class="hbars__track"><span class="hbars__fill" data-hbar style="width:${(d.value / max) * 100}%"></span></span><span class="hbars__val num">${String(d.value).replace('.', ',')}${unit}</span></li>`)}</ul>`;
}

/** Garis tren dengan titik; viewBox tetap sehingga skala mengikuti lebar kontainer. */
export function lineChart(data, { min = 90, max = 100, label = 'Tren', unit = '%' } = {}) {
  const W = 320, H = 150, px = 28, py = 22;
  const x = (i) => px + (i * (W - px * 2)) / (data.length - 1);
  const y = (v) => H - py - ((v - min) / (max - min)) * (H - py * 2);
  const pts = data.map((d, i) => `${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
  const grid = [min, (min + max) / 2, max].map((g) => raw(`<line x1="${px}" x2="${W - px}" y1="${y(g)}" y2="${y(g)}" class="lc__grid"/><text x="${px - 6}" y="${y(g) + 3}" class="lc__axis" text-anchor="end">${g}</text>`));
  return html`<svg class="linechart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}: ${data.map((d) => `${d.label} ${d.value}${unit}`).join(', ')}">
    ${grid}
    <polyline points="${pts}" class="lc__line" fill="none"/>
    ${data.map((d, i) => raw(`<circle cx="${x(i)}" cy="${y(d.value)}" r="3.5" class="lc__dot"/><text x="${x(i)}" y="${H - 5}" class="lc__axis" text-anchor="middle">${d.label}</text>`))}
  </svg>`;
}
