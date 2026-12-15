// « Rapports & analyses » (SPEC §7.4; the start of the page is in seq_wipe.jpg, crop/c072–c075):
//
//   head        title + italic « analyses », the sub of NAV (« Novembre 2026 · données consolidées à
//               17:40 »); on the right « Partager » (toast) and « Exporter » (menu: PDF, XLSX, send)
//   KPIs        four cards (odometers): Recettes du mois, Durée moyenne de séjour, Taux de
//               réhospitalisation, Satisfaction des patients, each with its delta pill (a decrease of
//               the stay or of the readmissions is good news: green, arrow down)
//   finance     « Recettes et dépenses »: area chart (2 series, gradient fills, tooltip), segmented
//               « 3 mois · 6 mois · 12 mois » that slides the window; the totals (recettes,
//               dépenses, marge) roll and the period line swaps with it
//   admissions  « Admissions par service »: horizontal bars with odometers (service icon, share);
//               hovering a row dims the others
//   beds        « Occupation des lits »: heatmap 7 days × 12 two-hour slots (diagonal wave, cell
//               tooltip with the date and the beds), colour scale in the head, peak / average / low
//   readmission « Motifs de réhospitalisation »: donut + legend, linked both ways (hovering a segment
//               or a legend row highlights the other; the centre rolls to the share of the cause)
//   reports     « Rapports récents »: rows (icon, title, « PDF · 2,4 Mo · date »), download button
//               (progress ring, then a check, then the demo toast)
//
// #/rapports?focus=<report id | finance | admissions | beds | readmissions | reports | kpi id>
// rings that card (or row) and scrolls it into view.
// Tour targets: rapports.share, rapports.export, rapports.export.<pdf | xlsx | send> (menu open),
// rapports.kpi.<recettes | sejour | rehospitalisation | satisfaction>, rapports.finance,
// rapports.range, rapports.range.<3 | 6 | 12>, rapports.revenue, rapports.finance.kebab,
// rapports.admissions, rapports.admissions.bars, rapports.admissions.row.<service id>,
// rapports.admissions.kebab, rapports.beds, rapports.heatmap, rapports.heatmap.peak,
// rapports.readmissions, rapports.donut, rapports.legend.<cause id>,
// rapports.readmissions.kebab, rapports.reports, rapports.reports.all, rapports.report.<id>,
// rapports.download.<report id>.
// Everything shown is fictional (src/data/hospital.js).
import {
  Ambulance, ArrowDownRight, ArrowUpRight, Baby, BedDouble, Bone, Brain, Check, ChevronDown, Download,
  EllipsisVertical, FileSpreadsheet, FileText, HeartPulse, Hospital, Printer, Ribbon, RotateCcw, Send,
  Share2, Smile, Users, Wallet,
} from 'lucide';
import { h, svg, icon, pageHead, seg, rich } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { areaChart, hBars, heatmap, donut, sparkArea } from '../ui/charts.js';
import { eur, pct, int, MONTHS, MONTHS_LONG, DAYS_LONG, NBSP, NNBSP, NDASH } from '../ui/fmt.js';
import {
  REPORT_KPIS, FINANCE, ADMISSIONS_BY_SERVICE, BED_HEATMAP, READMISSION_CAUSES, RECENT_REPORTS,
  DEPARTMENT_TOTALS,
} from '../data/hospital.js';
import './rapports.css'; // after the ui modules, so the page rules come later in the bundle

const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_IN = 'cubic-bezier(.55, 0, .85, .3)';
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const sum = (a) => a.reduce((x, y) => x + y, 0);

/** Swaps the text of a block with a short blur + slide (the old text leaves upward). */
function swapText(el, text) {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  const tok = (el._swap = {});
  const out = el.animate(
    [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-.3em)', filter: 'blur(3px)' }],
    { duration: 140, easing: EASE_IN, fill: 'forwards' },
  );
  out.onfinish = () => {
    if (el._swap !== tok) return;
    el.textContent = text;
    out.cancel();
    el.animate(
      [{ opacity: 0, transform: 'translateY(.3em)', filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 340, easing: EASE_OUT },
    );
  };
}

const kebab = (label = 'Plus d’options') =>
  h('button.kebab', { type: 'button', 'data-hover': '', 'aria-label': label, 'aria-haspopup': 'menu' }, icon(EllipsisVertical));

/** A thin bar that wipes in when played (the reveal calls play(); zero state: empty). */
function wipeBar(ratio, tone) {
  const fill = h('i', { style: { width: `${Math.round(ratio * 1000) / 10}%`, background: tone } });
  const el = h('span.rap-wipe.is-zero', { 'data-play': '' }, fill);
  let played = false;
  el.play = ({ delay = 0, instant = false } = {}) => {
    if (played) return el;
    played = true;
    el.classList.remove('is-zero');
    if (!instant) {
      fill.animate([{ clipPath: 'inset(0 100% 0 0 round 999rem)' }, { clipPath: 'inset(0 0 0 0 round 999rem)' }],
        { duration: 900, delay, easing: EASE_OUT, fill: 'backwards' });
    }
    return el;
  };
  return el;
}

/* ------------------------------------------------------------------------------------------------
 * KPI cards
 * ---------------------------------------------------------------------------------------------- */

const KPI_LOOK = {
  recettes: { icon: Wallet, tone: 'accent' },
  sejour: { icon: BedDouble, tone: 'white' },
  rehospitalisation: { icon: RotateCcw, tone: 'warn' },
  satisfaction: { icon: Smile, tone: 'ok' },
};

/**
 * The 12-month line on the right of each figure, déc. 2025 → nov. 2026 (the months of FINANCE): it
 * ends on the figure of the card and agrees with its delta (séjour: octobre 4,5 → 4,2 jours;
 * réhospitalisation: 8,9 % in novembre 2025 → 7,8 %; satisfaction: 89 % in novembre 2025 → 92 %).
 */
const KPI_TREND = {
  recettes: FINANCE.recettes,
  sejour: [4.8, 4.9, 4.7, 4.6, 4.7, 4.5, 4.4, 4.6, 4.5, 4.4, 4.5, 4.2],
  rehospitalisation: [8.8, 8.9, 8.7, 8.6, 8.5, 8.6, 8.3, 8.2, 8.3, 8.0, 7.9, 7.8],
  satisfaction: [89.4, 89.2, 90.1, 89.8, 90.4, 90.9, 91.2, 90.8, 91.5, 91.6, 91.9, 92],
};

function kpiCard(k) {
  const look = KPI_LOOK[k.id] || { icon: Wallet, tone: 'white' };
  // « 4,2 jours »: the number rolls, the word unit is smaller (« 2,48 M€ », « 7,8 % » stay whole)
  const [num, ...rest] = k.display.split(NBSP);
  const word = rest.join(NBSP);
  const trend = KPI_TREND[k.id];
  return h('section.card.rap-kpi', { 'data-hover': '', 'data-id': k.id },
    h('div.card-head',
      h('span.icon-dot.rap-ico', { class: look.tone === 'accent' ? 'is-accent' : 'is-' + look.tone }, icon(look.icon)),
      h('h2.card-title', k.label)),
    h('div.rap-kpi-row',
      h('div.kpi-value.rap-kpi-value', odometer(num), word ? h('span.kpi-unit', word) : null),
      // drawn by the reveal with the card (data-play)
      trend ? sparkArea(trend, { color: 'accent', area: true, glow: false, width: 0.2, className: 'rap-kpi-spark' }) : null),
    h('div.rap-kpi-foot',
      h('span.rap-delta', { class: [k.good ? 'is-good' : 'is-bad'] },
        icon(k.trend === 'down' ? ArrowDownRight : ArrowUpRight, { stroke: 2.3 }),
        odometer(k.delta)),
      h('span', k.compare)));
}

/* ------------------------------------------------------------------------------------------------
 * the page
 * ---------------------------------------------------------------------------------------------- */

export default {
  id: 'rapports',
  render(ctx) {
    const p = ctx.page;
    const now = ctx.now();
    const demo = () => ctx.toast();

    /* ---- head */
    const share = h('button.btn.rap-share', { type: 'button', 'data-hover': '', onClick: demo }, icon(Share2), 'Partager');
    const exportBtn = h('button.btn.btn-primary.rap-export', {
      type: 'button', 'data-hover': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      onClick: () => {
        const items = [
          { label: 'Rapport complet', value: 'pdf', icon: FileText, hint: 'PDF' },
          { label: 'Données brutes', value: 'xlsx', icon: FileSpreadsheet, hint: 'XLSX' },
          '-',
          { label: 'Envoyer à la direction', value: 'send', icon: Send },
        ];
        const pop = ctx.menu(exportBtn, items, { align: 'end', width: 16.5, className: 'rap-export-menu', onSelect: demo });
        if (pop) pop.querySelectorAll('.menu-item').forEach((b, i) => b.setAttribute('data-tour', `rapports.export.${['pdf', 'xlsx', 'send'][i]}`));
      },
    }, icon(Download), 'Exporter', icon(ChevronDown, { className: 'rap-chev' }));
    const head = pageHead({ title: p.title, em: p.em, sub: p.sub, actions: [share, exportBtn] });

    /* ---- KPI cards */
    const kpis = h('div.rap-kpis', REPORT_KPIS.map((k) => ctx.register('rapports.kpi.' + k.id, kpiCard(k))));

    /* ---- Recettes et dépenses */
    let win = 12;
    const n = FINANCE.labels.length;
    const monthOf = (i) => (11 + i) % 12; // FINANCE starts in December 2025
    const rangeText = (w) => {
      const a = n - w;
      const b = n - 1;
      const ya = FINANCE.years[a];
      const yb = FINANCE.years[b];
      return ya === yb
        ? `De ${MONTHS_LONG[monthOf(a)]} à ${MONTHS_LONG[monthOf(b)]} ${yb}`
        : `De ${MONTHS_LONG[monthOf(a)]} ${ya} à ${MONTHS_LONG[monthOf(b)]} ${yb}`;
    };
    const totals = (w) => {
      const R = sum(FINANCE.recettes.slice(-w));
      const D = sum(FINANCE.depenses.slice(-w));
      return { R, D, M: ((R - D) / R) * 100 };
    };
    const T = totals(win);
    const sumR = odometer(eur(T.R));
    const sumD = odometer(eur(T.D));
    const sumM = odometer(pct(T.M, 1));
    const finSub = h('p.card-sub.rap-swap', { 'data-text': rangeText(win) }, rangeText(win));
    const fin = areaChart({
      labels: FINANCE.labels,
      series: [
        { name: 'Recettes', values: FINANCE.recettes },
        { name: 'Dépenses', values: FINANCE.depenses },
      ],
      window: win,
      yFormat: (v) => eur(v, { digits: 1 }),
      valueFormat: (v) => eur(v),
      tipTitle: (i) => `${cap(MONTHS_LONG[monthOf(i)])} ${FINANCE.years[i]}`,
      className: 'rap-fin-chart',
    });
    const range = seg(FINANCE.windows.map((w) => ({ value: w.id, label: w.label })), {
      value: win,
      size: 'sm',
      label: 'Période du graphique',
      className: 'rap-range',
      onChange: (w) => {
        if (w === win) return;
        win = w;
        fin.update({ window: w }, { duration: 750 });
        const t = totals(w);
        sumR.set(eur(t.R));
        sumD.set(eur(t.D));
        sumM.set(pct(t.M, 1));
        swapText(finSub, rangeText(w));
      },
    });
    const finKebab = kebab();
    finKebab.addEventListener('click', () => ctx.menu(finKebab, [
      { label: 'Exporter les données', value: 'xlsx', icon: Download, hint: 'XLSX' },
      { label: 'Imprimer le graphique', value: 'print', icon: Printer },
    ], { align: 'end', width: 15.5, onSelect: demo }));
    const sumItem = (label, tone, value, cls = '') =>
      h('div.rap-sum-item', { class: cls },
        h('span.rap-sum-label', tone ? h('i', { style: { background: `var(--${tone})` } }) : null, label),
        h('span.rap-sum-value', value));
    const finance = h('section.card.rap-fin', { 'data-hover': '' },
      h('div.card-head',
        h('div', h('h2.card-title', 'Recettes et dépenses'), finSub),
        h('div.card-actions', range, finKebab)),
      h('div.rap-sum', { 'data-cascade': '' },
        sumItem('Recettes', 'chart-1', sumR),
        sumItem('Dépenses', 'chart-3', sumD),
        sumItem('Marge', null, sumM, 'is-margin')),
      fin);

    /* ---- Admissions par service */
    const ADM_ICONS = { urgences: Ambulance, cardiologie: HeartPulse, pediatrie: Baby, neurologie: Brain, orthopedie: Bone, oncologie: Ribbon };
    const admTotal = sum(ADMISSIONS_BY_SERVICE.map((a) => a.value));
    const bars = hBars(ADMISSIONS_BY_SERVICE, { className: 'rap-adm-bars' });
    bars.querySelectorAll('.ch-hb').forEach((row, i) => {
      const a = ADMISSIONS_BY_SERVICE[i];
      const lab = row.querySelector('.ch-hb-label');
      lab.prepend(h('span.rap-adm-ico', icon(ADM_ICONS[a.id] || Hospital)));
      lab.append(h('span.rap-adm-share', pct((a.value / admTotal) * 100)));
      row.setAttribute('data-hover', '');
      row.dataset.id = a.id;
      ctx.register('rapports.admissions.row.' + a.id, row);
    });
    const admKebab = kebab();
    admKebab.addEventListener('click', () => ctx.menu(admKebab, [
      { label: 'Voir les services', value: 'services', icon: Hospital },
      { label: 'Exporter les données', value: 'xlsx', icon: Download, hint: 'XLSX' },
    ], { align: 'end', width: 15.5, onSelect: (v) => (v === 'services' ? ctx.navigate('services') : demo()) }));
    const admissions = h('section.card.rap-adm', { 'data-hover': '' },
      h('div.card-head',
        h('div', h('h2.card-title', 'Admissions par service'), h('p.card-sub', `${cap(MONTHS_LONG[now.getMonth()])} ${now.getFullYear()} · ${int(admTotal)} admissions`)),
        h('div.card-actions', admKebab)),
      bars);

    /* ---- Occupation des lits: the seven days before today (lun. → dim.) */
    const H = BED_HEATMAP;
    const dow = (now.getDay() + 6) % 7; // 0 = Monday
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dow - 7);
    const dayOf = (r) => new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + r);
    const d0 = dayOf(0);
    const d6 = dayOf(6);
    const weekText = d0.getMonth() === d6.getMonth()
      ? `Du ${d0.getDate()} au ${d6.getDate()} ${MONTHS[d6.getMonth()]}`
      : `Du ${d0.getDate()} ${MONTHS[d0.getMonth()]} au ${d6.getDate()} ${MONTHS[d6.getMonth()]}`;
    const slot = (c) => `${c * 2}${NBSP}h${NDASH}${(c * 2 + 2) % 24}${NBSP}h`;
    const beds = DEPARTMENT_TOTALS.beds.total;
    let peak = { r: 0, c: 0, v: -1 };
    let low = { r: 0, c: 0, v: Infinity };
    let total = 0;
    H.values.forEach((row, r) => row.forEach((v, c) => {
      total += v;
      if (v > peak.v) peak = { r, c, v };
      if (v < low.v) low = { r, c, v };
    }));
    const avg = total / (H.values.length * H.values[0].length);
    const heat = heatmap(H.values, {
      rows: H.days,
      cols: H.slots,
      min: H.min,
      max: H.max,
      from: '--heat-lo', // rapports.css: a wider range in dark
      to: '--heat-hi',
      className: 'rap-heatmap',
      tip: (r, c, v) => {
        const d = dayOf(r);
        return `<div class="ch-tip-t">${cap(DAYS_LONG[d.getDay()])} ${d.getDate()} ${MONTHS[d.getMonth()]} · ${slot(c)}</div>`
          + `<div class="ch-tip-row"><i style="background:var(--chart-1)"></i><span>Occupation</span><b>${pct(v)}</b></div>`
          + `<div class="ch-tip-row"><i style="background:var(--chart-3)"></i><span>Lits occupés</span><b>${int(Math.round((v / 100) * beds))} sur ${int(beds)}</b></div>`;
      },
    });
    const peakCell = heat.querySelectorAll('.ch-heat-cell')[peak.r * H.values[0].length + peak.c];
    if (peakCell) peakCell.classList.add('rap-peak');
    const stat = (label, value, note) => h('div.rap-stat', h('span.rap-stat-label', label), h('span.rap-stat-value', odometer(pct(value))), note ? h('span.rap-stat-note', note) : null);
    const bedsCard = h('section.card.rap-beds', { 'data-hover': '' },
      h('div.card-head',
        h('div', h('h2.card-title', 'Occupation des lits'), h('p.card-sub', `${weekText} · par tranche de 2${NBSP}h`)),
        h('div.card-actions', h('div.rap-scale', { 'aria-hidden': 'true' }, h('span', pct(H.min)), h('i'), h('span', pct(H.max))))),
      heat,
      h('div.rap-stats', { 'data-cascade': '' },
        stat('Pic', peak.v, `${H.days[peak.r]} ${H.slots[peak.c]}`),
        stat('Moyenne', avg, 'sur 7 jours'),
        stat('Creux', low.v, `${H.days[low.r]} ${H.slots[low.c]}`)));

    /* ---- Motifs de réhospitalisation: donut + legend, linked both ways */
    const rate = REPORT_KPIS.find((k) => k.id === 'rehospitalisation');
    const causesTotal = sum(READMISSION_CAUSES.map((c) => c.value));
    const centerNum = odometer(rate ? rate.display : pct(7.8, 1));
    const centerLab = h('span.rap-donut-lab.rap-swap', { 'data-text': 'taux global' }, 'taux global');
    const legend = h('div.rap-legend', { 'data-cascade': '' });
    let hovered = -1;
    const dn = donut(READMISSION_CAUSES.map((c) => ({ value: c.value, color: c.color, label: c.label })), {
      thickness: 0.22,
      className: 'rap-donut',
      onHover: (i) => {
        hovered = i;
        legend.classList.toggle('has-on', i >= 0);
        [...legend.children].forEach((r, k) => r.classList.toggle('is-on', k === i));
        if (!dn.played) return;
        const c = READMISSION_CAUSES[i];
        centerNum.set(c ? pct((c.value / causesTotal) * 100) : rate.display, { turns: 0, duration: 520 });
        swapText(centerLab, c ? 'des cas' : 'taux global');
      },
    });
    dn.center.append(h('span.rap-donut-num', centerNum), centerLab);
    READMISSION_CAUSES.forEach((c, i) => {
      const tone = `var(--${c.color})`;
      const share = c.value / causesTotal;
      const row = h('div.rap-leg', {
        'data-hover': '', 'data-id': c.id,
        onPointerenter: () => dn.highlight(i),
        onPointerleave: () => { if (hovered === i) dn.highlight(-1); },
      },
      h('span.dot', { style: { '--tone': tone } }),
      h('span.rap-leg-label', c.label),
      wipeBar(share / Math.max(...READMISSION_CAUSES.map((x) => x.value / causesTotal)), tone),
      h('b.rap-leg-value', pct(share * 100)));
      legend.append(row);
      ctx.register('rapports.legend.' + c.id, row);
    });
    const readmKebab = kebab();
    readmKebab.addEventListener('click', () => ctx.menu(readmKebab, [
      { label: 'Voir les patients', value: 'patients', icon: Users },
      { label: 'Exporter les données', value: 'xlsx', icon: Download, hint: 'XLSX' },
    ], { align: 'end', width: 15.5, onSelect: (v) => (v === 'patients' ? ctx.navigate('patients') : demo()) }));
    const readmissions = h('section.card.rap-readm', { 'data-hover': '' },
      h('div.card-head',
        h('div', h('h2.card-title', 'Motifs de réhospitalisation'), h('p.card-sub', 'Sur les 12 derniers mois')),
        h('div.card-actions', readmKebab)),
      h('div.rap-readm-body', { 'data-cascade': '' }, h('div.rap-donut-wrap', dn), legend));

    /* ---- Rapports récents: download -> progress ring -> check -> demo toast */
    const download = (btn) => {
      if (btn.classList.contains('is-busy') || btn.classList.contains('is-done')) return;
      btn.classList.add('is-busy');
      const ring = btn.querySelector('.rap-dl-ring circle');
      const arrow = btn.querySelector('.rap-dl-arrow');
      arrow.animate([
        { transform: 'none', opacity: 1 },
        { transform: 'translateY(.3rem)', opacity: 0.2, offset: 0.5 },
        { transform: 'translateY(-.35rem)', opacity: 0, offset: 0.501 },
        { transform: 'none', opacity: 1 },
      ], { duration: 820, easing: EASE_OUT });
      ring.animate([{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 900, easing: 'cubic-bezier(.45, .05, .3, 1)' });
      ctx.timeout(() => {
        btn.classList.remove('is-busy');
        btn.classList.add('is-done');
        btn.setAttribute('aria-label', btn.dataset.done);
        demo();
        ctx.timeout(() => {
          btn.classList.remove('is-done');
          btn.setAttribute('aria-label', btn.dataset.label);
        }, 2600);
      }, 900);
    };
    const docRows = RECENT_REPORTS.map((r, i) => {
      const xlsx = /^XLSX/.test(r.meta);
      const label = `Télécharger «${NNBSP}${r.title}${NNBSP}»`;
      const dl = h('button.btn.btn-icon.btn-sm.rap-dl', {
        type: 'button', 'data-hover': '', 'aria-label': label, 'data-label': label, 'data-done': 'Téléchargé',
        onClick: () => download(dl),
      },
      h('span.rap-dl-ok', { 'aria-hidden': 'true' }),
      icon(Download, { className: 'rap-dl-arrow' }),
      icon(Check, { className: 'rap-dl-check', stroke: 2.4 }),
      h('span.rap-dl-ring', { 'aria-hidden': 'true' }, svg('svg', { viewBox: '0 0 40 40' }, svg('circle', { cx: 20, cy: 20, r: 18.5, pathLength: 1 }))));
      ctx.register('rapports.download.' + r.id, dl);
      const row = h('div.rap-doc', { 'data-hover': '', 'data-id': r.id },
        h('span.rap-doc-ico', { class: xlsx ? 'is-xlsx' : 'is-pdf' }, icon(xlsx ? FileSpreadsheet : FileText)),
        h('div.rap-doc-text',
          h('div.rap-doc-title', rich(r.title)),
          h('div.rap-doc-meta', h('span', r.meta), h('span.rap-doc-sep', '·'), h('span', r.date))),
        i === 0 ? h('span.tag.rap-doc-new', 'Nouveau') : null,
        dl);
      ctx.register('rapports.report.' + r.id, row);
      return row;
    });
    const allBtn = h('button.btn.btn-ghost.btn-sm.rap-all', { type: 'button', 'data-hover': '', onClick: demo }, 'Tout voir');
    const reports = h('section.card.rap-docs', { 'data-hover': '' },
      h('div.card-head',
        h('div', h('h2.card-title', 'Rapports récents'), h('p.card-sub', `${int(RECENT_REPORTS.length)} documents · ${MONTHS_LONG[now.getMonth()]} ${now.getFullYear()}`)),
        h('div.card-actions', allBtn)),
      h('div.rap-doc-list', { 'data-cascade': '' }, docRows));

    /* ---- tour targets */
    ctx.register('rapports.share', share);
    ctx.register('rapports.export', exportBtn);
    ctx.register('rapports.finance', finance);
    ctx.register('rapports.range', range);
    range.querySelectorAll('.seg-btn').forEach((b) => ctx.register('rapports.range.' + b.dataset.value, b));
    ctx.register('rapports.revenue', fin);
    ctx.register('rapports.finance.kebab', finKebab);
    ctx.register('rapports.admissions', admissions);
    ctx.register('rapports.admissions.bars', bars);
    ctx.register('rapports.admissions.kebab', admKebab);
    ctx.register('rapports.beds', bedsCard);
    ctx.register('rapports.heatmap', heat);
    if (peakCell) ctx.register('rapports.heatmap.peak', peakCell);
    ctx.register('rapports.readmissions', readmissions);
    ctx.register('rapports.donut', dn);
    ctx.register('rapports.readmissions.kebab', readmKebab);
    ctx.register('rapports.reports', reports);
    ctx.register('rapports.reports.all', allBtn);

    finance.dataset.id = 'finance';
    admissions.dataset.id = 'admissions';
    bedsCard.dataset.id = 'beds';
    readmissions.dataset.id = 'readmissions';
    reports.dataset.id = 'reports';

    return h('div.rap',
      head,
      kpis,
      h('div.rap-grid', finance, admissions, bedsCard, readmissions, reports));
  },

  mount(el, ctx) {
    const f = ctx.params.focus;
    if (!f) return undefined;
    const row = el.querySelector(`.rap-doc[data-id="${CSS.escape(f)}"]`);
    const card = row ? row.closest('.card') : el.querySelector(`.card[data-id="${CSS.escape(f)}"]`);
    if (!card) return undefined;
    ctx.timeout(() => {
      (row || card).scrollIntoView({ block: 'center', behavior: 'smooth' });
      if (row) ctx.timeout(() => row.classList.add('is-focus'), 700); // once the row has revealed
      else card.classList.add('is-focus-ring');
    }, 700);
    return undefined;
  },
};
