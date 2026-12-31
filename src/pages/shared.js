/** Blok tampilan yang dipakai lintas halaman. */
import { html, raw } from '../utils/dom.js';
import { icon } from '../components/icons.js';
import { fmtDate, fmtShort, startOfDay } from '../utils/format.js';
import { TODAY } from '../api/demo-data.js';

export const crumbsFor = (label) => [{ label: 'Beranda', href: '#/dashboard' }, { label }];

export function kpiStrip(items) {
  return html`<section class="card kpis" data-anim aria-label="Ringkasan">${items.map((k) => html`<div class="kpi">
    <div class="kpi__label">${k.label}</div>
    <div class="kpi__value num" ${k.count != null ? raw(`data-count="${k.count}" data-decimals="${k.decimals || 0}" data-prefix="${k.prefix || ''}" data-suffix="${k.suffix || ''}"`) : ''}>${k.text ?? ''}</div>
    ${k.sub ? html`<div class="kpi__sub ${k.tone ? 'kpi__sub--' + k.tone : ''}">${k.sub}</div>` : ''}</div>`)}</section>`;
}

export function attentionCard(items) {
  if (!items?.length) return html`<section class="card card--pad" data-anim><div class="row">${icon('check', 20)}<strong>Tidak ada hal yang perlu ditindaklanjuti hari ini.</strong></div></section>`;
  return html`<section class="card" data-anim aria-labelledby="att-t"><div class="card__head"><h2 class="card__title" id="att-t">Perlu perhatian</h2></div>
    <div class="card__body"><ul class="list">${items.map((a) => html`<li><span class="dot dot--${a.tone}" aria-hidden="true"></span><span class="list__main">${a.title}</span><a class="btn btn--sm" href="${a.to}">${a.cta}</a></li>`)}</ul></div></section>`;
}

export function relDay(offset) {
  if (offset === 0) return 'Hari ini';
  if (offset === 1) return 'Besok';
  const d = new Date(TODAY.getTime() + offset * 86400000);
  return fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function agendaCard(events, title = 'Agenda terdekat') {
  return html`<section class="card" data-anim><div class="card__head"><h2 class="card__title">${title}</h2><a class="btn btn--ghost btn--sm" href="#/agenda">Semua</a></div>
    <div class="card__body">${events.length ? html`<ul class="list">${events.map((e) => html`<li><span class="datebox" aria-hidden="true"><b>${new Date(TODAY.getTime() + e.offset * 86400000).getDate()}</b>${fmtDate(new Date(TODAY.getTime() + e.offset * 86400000), { month: 'short' })}</span>
      <span class="list__main"><span class="list__title">${e.title}</span><span class="small muted">${relDay(e.offset)} · ${e.time} · ${e.place}</span></span></li>`)}</ul>` : html`<p class="muted small">Tidak ada agenda.</p>`}</div></section>`;
}

export function scheduleCard(schedule, title = 'Jadwal hari ini') {
  return html`<section class="card" data-anim><div class="card__head"><h2 class="card__title">${title}</h2><span class="chip">XI IPA 1</span></div>
    <div class="card__body">${schedule.length ? html`<ol class="timeline">${schedule.map((s) => html`<li><span class="timeline__time num">${s.time}</span><span class="timeline__body"><b>${s.subject}</b><span class="small muted">${s.teacher} · ${s.room}</span></span></li>`)}</ol>` : html`<p class="muted small">Tidak ada jadwal pelajaran hari ini (akhir pekan).</p>`}</div></section>`;
}

export const dueLabel = (d) => {
  const diff = Math.round((startOfDay(d) - startOfDay(TODAY)) / 86400000);
  if (diff < 0) return `Lewat ${-diff} hari`;
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  return fmtShort(d);
};
