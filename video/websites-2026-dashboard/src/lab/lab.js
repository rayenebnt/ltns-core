// Test bench of the UI primitives: LAB=1 node build.mjs -> dist/lab.html (one self-contained file).
// Every odometer, chart and avatar of src/ui, composed on glass cards the way the pages use them,
// with the real tokens and card kit of src/style.css (light and dark). Fictional data only.
//
//   ?theme=dark      start in the dark theme (the « Thème » button toggles)
//   ?instant=1       every component in its final state at once (no reveal)
//   ?reveal=shell    play the build-in with the shell's engine (src/ui/reveal.js) instead of the
//                    lab's own copy of the SPEC §6 choreography
//   ?hover=<css>     (screenshots) puts .is-hover on the elements matching the selector
import '../style.css';
import './lab.css';
import {
  Activity, Ambulance, ArrowDownRight, ArrowUpRight, Baby, BedDouble, Bone, Brain, CalendarDays,
  Clock, Download, Droplet, EllipsisVertical, FileSpreadsheet, FileText, HeartPulse, Moon, Play,
  Ribbon, RotateCcw, Shuffle, Smile, Sun, TriangleAlert, Users, Wallet, Wind,
} from 'lucide';
import { h, icon, seg } from '../ui/dom.js';
import { reveal as shellReveal } from '../ui/reveal.js';
import { odometer } from '../ui/odometer.js';
import { sparkArea, miniBars, barcode, lineChart, areaChart, radialBars, donut, ringGauge, hBars, heatmap, stars, progress } from '../ui/charts.js';
import { avatar, initials, AVATAR_IDS } from '../ui/avatars.js';
import { fr, int, dec, pct, eur, time, dayDate, longDate, monthYear, range, duration, ago, toMinutes, unit, MONTHS_LONG, NNBSP } from '../ui/fmt.js';
import {
  TODAY, USER, STATS, PERIODS, DEFAULT_PERIOD, OPERATIONS, OPERATIONS_SERIES, FLUX, ON_CALL, ON_CALL_READY,
  PROVIDERS, providerById, STATUS, STATUS_ORDER, STATUS_COUNTS, NIGHT_TEAM, NEXT_HANDOVER, DEPARTMENTS,
  DEPARTMENT_TOTALS, REPORT_KPIS, FINANCE, ADMISSIONS_BY_SERVICE, BED_HEATMAP, READMISSION_CAUSES,
  RECENT_REPORTS, PATIENTS, PATIENT_STATUS, PATIENT_TOTALS, MONITOR,
} from '../data/hospital.js';

const q = new URLSearchParams(location.search);
const html = document.documentElement;
if (q.get('theme') === 'dark') html.dataset.theme = 'dark';
const INSTANT = q.get('instant') === '1';
const SHELL = q.get('reveal') === 'shell';
const NOW = TODAY.time; // « now » of the fictional day: 17:41

const ICONS = { HeartPulse, Brain, Baby, Bone, Ambulance, Ribbon, Wallet, BedDouble, RotateCcw, Smile, FileText, FileSpreadsheet, Users };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------------------------------------
 * small builders (the kit classes come from style.css)
 * ---------------------------------------------------------------------------------------------- */

const kebab = () => h('button.kebab', { type: 'button', 'data-hover': '', 'aria-label': 'Plus d’options' }, icon(EllipsisVertical));
const title = (text, sub) => (sub ? h('div', null, h('h3.card-title', null, text), h('p.card-sub', null, fr(sub))) : h('h3.card-title', null, text));
function head(text, { ico, sub, actions, more = true } = {}) {
  return h('div.card-head', null,
    ico ? h('span.icon-dot', null, icon(ico)) : null,
    title(text, sub),
    actions || more ? h('div.card-actions', null, actions || null, more ? kebab() : null) : null,
  );
}
const pill = (st, text, extra = '') => h('span.status.is-sm', { class: [st.pill, extra] }, text ?? st.label);
const delta = (odo, { trend = 'up', good = true } = {}) =>
  h('span.kpi-delta', { class: [trend, good ? 'good' : 'bad'] }, icon(trend === 'up' ? ArrowUpRight : ArrowDownRight), odo);

/* ------------------------------------------------------------------------------------------------
 * 1. Tableau de bord: stat cards (period), operational chart (Mensuel / Hebdo), patient flow, on-call
 * ---------------------------------------------------------------------------------------------- */

const S0 = STATS[DEFAULT_PERIOD];
const stat = {
  rdv: { odo: odometer(S0.rendezVous.text), chart: sparkArea(S0.rendezVous.spark), d: odometer(S0.rendezVous.deltaText), cmp: h('span', null, S0.rendezVous.compare) },
  pat: { odo: odometer(S0.patients.text), chart: miniBars(S0.patients.bars), d: odometer(S0.patients.deltaText), cmp: h('span', null, S0.patients.compare) },
  alr: { odo: odometer(S0.alertes.text), chart: barcode(S0.alertes.barcode), d: odometer(S0.alertes.actionText) },
};
const statCard = (label, ico, s, foot) =>
  h('article.card.stat.kpi', null,
    h('div.card-head', null, h('span.icon-dot', null, icon(ico)), h('h3.card-title', null, label)),
    h('div.stat-row', null, h('div.kpi-value', null, s.odo), s.chart),
    h('div.kpi-foot', null, foot),
  );

function setPeriod(id) {
  const S = STATS[id];
  stat.rdv.odo.set(S.rendezVous.text);
  stat.rdv.chart.update(S.rendezVous.spark);
  stat.rdv.d.set(S.rendezVous.deltaText);
  stat.rdv.cmp.textContent = S.rendezVous.compare;
  stat.pat.odo.set(S.patients.text);
  stat.pat.chart.update(S.patients.bars);
  stat.pat.d.set(S.patients.deltaText);
  stat.pat.cmp.textContent = S.patients.compare;
  stat.alr.odo.set(S.alertes.text);
  stat.alr.chart.update(S.alertes.barcode);
  stat.alr.d.set(S.alertes.actionText);
}

let opMode = 'mensuel';
const opData = (m) => ({
  labels: OPERATIONS[m].labels,
  series: [
    { name: OPERATIONS_SERIES.admissions, values: OPERATIONS[m].admissions },
    { name: OPERATIONS_SERIES.sorties, values: OPERATIONS[m].sorties },
  ],
  area: { name: OPERATIONS_SERIES.capacite, values: OPERATIONS[m].capacite },
});
const opChart = lineChart({
  ...opData('mensuel'),
  className: 'op-chart',
  tipTitle: (i, label) => (opMode === 'mensuel' ? `${cap(MONTHS_LONG[i])} 2026` : `Semaine ${label.slice(1)}`),
});
const opSeg = seg([{ value: 'mensuel', label: 'Mensuel' }, { value: 'hebdo', label: 'Hebdo' }], {
  value: 'mensuel',
  size: 'sm',
  onChange: (m) => {
    opMode = m;
    opChart.update(opData(m));
  },
});

const flow = radialBars({ value: FLUX.ratio });
flow.center.append(
  h('div.flow-num', null, odometer(FLUX.text)),
  h('div.flow-lab', null, FLUX.label),
  h('div.flow-delta', null, h('b', null, icon(ArrowUpRight), odometer(FLUX.deltaText)), FLUX.compare),
);

const onCallCard = h('article.card', null,
  h('div.card-head', null, h('h3.card-title', null, 'Équipe de garde'), h('span.status.ok.is-sm', null, `${ON_CALL_READY} prêts`), h('div.card-actions', null, kebab())),
  h('div.oncall', null, ON_CALL.map((o) => {
    const st = STATUS[o.provider.status];
    return h('div.oncall-row', null,
      avatar(o.provider.avatar, { size: 2.5, status: o.provider.status, ring: false }),
      h('div.who', null, h('b', null, o.provider.name), h('small', null, o.subtitle)),
      pill(st, null, 'is-white'),
    );
  })),
);

const secDashboard = section('Tableau de', 'bord', 'Compteurs (odomètres), mini-graphiques, courbes, jauge radiale. Le sélecteur de période relance les chiffres et transforme les graphiques.', [
  h('div.lab-grid.g3', null,
    statCard('Rendez-vous', CalendarDays, stat.rdv, [delta(stat.rdv.d), stat.rdv.cmp]),
    statCard('Patients actifs', Users, stat.pat, [delta(stat.pat.d), stat.pat.cmp]),
    statCard('Alertes critiques', TriangleAlert, stat.alr, [h('span.dot.danger'), h('span.kpi-delta', null, stat.alr.d), 'nécessitent une action immédiate']),
  ),
  h('div.lab-grid.g-ops', null,
    h('article.card', null,
      head('Activité opérationnelle', { actions: opSeg }),
      opChart,
      h('div.legend-inline', null,
        h('span', null, h('i', { style: { background: 'var(--ink-2)' } }), OPERATIONS_SERIES.admissions),
        h('span', null, h('i', { style: { background: 'var(--chart-2)' } }), OPERATIONS_SERIES.sorties),
        h('span', null, h('i', { style: { background: 'var(--chart-area)' } }), OPERATIONS_SERIES.capacite),
      ),
    ),
    h('article.card', null, head('Flux de patients'), h('div.flow', null, flow)),
    onCallCard,
  ),
]);

/* ------------------------------------------------------------------------------------------------
 * 2. Équipe soignante: provider cards, shift coverage donut, next handover
 * ---------------------------------------------------------------------------------------------- */

function providerCard(p) {
  const st = STATUS[p.status];
  const onShift = !!p.shift;
  return h('article.card.prov', { 'data-hover': '' },
    h('div.prov-top', null, avatar(p.avatar, { size: 4.4, status: p.status }), pill(st, null, 'is-white')),
    h('div', null, h('div.prov-name', null, p.name), h('div.prov-role', null, p.role)),
    h('div.prov-meta', null, h('span.tag', null, p.department), stars(p.rating), odometer(p.ratingText, { className: 'prov-rating' })),
    h('div.boxes', null,
      h('div.box', null, h('small', null, 'Patients aujourd’hui'), h('b', null, odometer(p.patientsText))),
      h('div.box', null, h('small', null, 'Expérience'), h('b', null, odometer(p.experienceText))),
    ),
    h('div', null,
      h('div.shift', null, icon(Clock), h('span', null, p.shiftText)),
      onShift ? progress({ start: p.shift.start, end: p.shift.end, now: NOW }) : progress({ off: true, now: NOW }),
    ),
  );
}

const coverageLegend = h('div.legend');
const coverage = donut(
  STATUS_ORDER.map((k) => ({ value: STATUS_COUNTS[k], color: STATUS[k].tone, label: STATUS[k].label })),
  {
    onHover: (i) => {
      coverageLegend.classList.toggle('has-on', i >= 0);
      [...coverageLegend.children].forEach((r, k) => r.classList.toggle('is-on', k === i));
    },
  },
);
coverage.center.append(h('div.donut-num', null, odometer(String(PROVIDERS.length))), h('div.donut-lab', null, 'soignants'));
STATUS_ORDER.forEach((k) => {
  const bar = h('i', { style: { width: `${(STATUS_COUNTS[k] / PROVIDERS.length) * 100}%`, background: STATUS[k].color } });
  coverageLegend.append(h('div.legend-row', null, h('span.dot', { style: { '--tone': STATUS[k].color } }), h('span', null, STATUS[k].label), h('b', null, odometer(String(STATUS_COUNTS[k]))), h('span.legend-bar', null, bar)));
});

const untilHandover = toMinutes(NEXT_HANDOVER.time) - toMinutes(NOW);
const handoverCard = h('article.card', null,
  head(NEXT_HANDOVER.label, { more: false, actions: h('span.status.info.is-sm', null, 'Équipe de nuit') }),
  h('div.handover', null,
    h('div', null, h('div.handover-time', null, odometer(NEXT_HANDOVER.time)), h('div.handover-in', null, 'dans ', h('b', null, odometer(duration(untilHandover))))),
    h('div.av-stack', null, NIGHT_TEAM.map((n) => avatar(n.avatar, { size: 2.3, alt: n.name }))),
  ),
);

const team = ['rousseau', 'fontaine', 'marchand', 'girard', 'lambert', 'haddad'].map(providerById);
const secTeam = section('Équipe', 'soignante', 'Avatars avec anneau de statut, étoiles, odomètres, barre de garde avec repère « maintenant » (17:41), anneau de couverture.', [
  // six provider cards on the left (3 × 2), the coverage and handover cards stacked on the right
  h('div.lab-grid.g-team.is-top', null,
    ...team.map(providerCard),
    h('div.col.team-side', null,
      h('article.card', null,
        h('div.card-head', null, h('h3.card-title', null, 'Couverture des gardes'), h('span.status.ok.is-sm.is-live', null, 'En direct')),
        h('div.donut-wrap', null, coverage),
        coverageLegend,
      ),
      handoverCard,
    ),
  ),
]);

/* ------------------------------------------------------------------------------------------------
 * 3. Services: KPI odometers, department cards with ring gauges and glowing sparklines
 * ---------------------------------------------------------------------------------------------- */

function kpiCard(label, ico, value, foot, { accent = false } = {}) {
  return h('article.card.kpi.rep-kpi', null,
    h('div.card-head', null, h('span.icon-dot', { class: accent ? 'is-accent' : '' }, icon(ico)), h('h3.card-title', null, label)),
    h('div.kpi-value', null, value),
    h('div.kpi-foot', null, foot),
  );
}

function depCard(d) {
  const ring = ringGauge(d.occupancy, { color: d.tone });
  ring.center.append(h('div.ring-pct', null, odometer(d.occupancyText)), h('div.ring-lab', null, 'occupé'));
  const row = (ico, label, value, of) => h('div.dep-row', null, icon(ico), h('span', null, label), h('b', null, odometer(String(value)), of ? h('small', null, of) : null));
  return h('article.card.dep', { 'data-hover': '' },
    h('div.dep-h', null,
      h('span.icon-dot.is-accent.is-tile', null, icon(ICONS[d.icon] || Activity)),
      title(d.name, d.location),
      kebab(),
    ),
    h('div.dep-body', null,
      ring,
      h('div.dep-rows', null,
        row(BedDouble, 'Lits', d.beds.used, `/${d.beds.total}`),
        row(Users, 'En poste', d.staff.on, `/${d.staff.total}`),
        row(Clock, 'Attente', d.wait, '\u00a0min'),
        h('span.status.is-sm', { class: d.pill }, d.loadLabel),
      ),
    ),
    h('div.dep-foot', null,
      avatar(d.head, { size: 2.3 }),
      h('div', null, h('small', null, 'Chef de service'), h('b', null, d.headProvider.name)),
      // a calm line: the domain is padded so a 6-point weekly swing stays a gentle wave
      sparkArea(d.week, { color: d.tone, area: false, glow: true, width: 0.16, min: Math.min(...d.week) - 14, max: Math.max(...d.week) + 4 }),
    ),
  );
}

const T = DEPARTMENT_TOTALS;
const secServices = section('Vue d’ensemble des', 'services', 'Anneaux d’occupation (orange au-delà de 80 %), lignes lumineuses, valeurs avec unités.', [
  h('div.lab-grid.g4', null,
    kpiCard('Services', Activity, odometer(String(T.count)), `${T.above85} au-dessus de ${pct(85)} d’occupation`, { accent: true }),
    kpiCard('Lits occupés', BedDouble, odometer(String(T.beds.used)), `sur ${T.beds.total} · ${pct(T.occupancyPct)} au total`),
    kpiCard('Soignants en poste', Users, odometer(String(T.staff)), [delta(odometer(pct(T.staffDelta))), 'depuis la relève']),
    kpiCard('Attente moyenne', Clock, odometer(unit(T.wait, 'min')), `${pct(T.waitFaster)} plus rapide que la semaine dernière`),
  ),
  h('div.lab-grid.g3', null, DEPARTMENTS.slice(0, 3).map(depCard)),
  h('div.lab-grid.g3', null, DEPARTMENTS.slice(3).map(depCard)),
]);

/* ------------------------------------------------------------------------------------------------
 * 4. Rapports: KPI odometers, area chart (3 / 6 / 12 mois), horizontal bars, heatmap, donut
 * ---------------------------------------------------------------------------------------------- */

const monthOf = (i) => (11 + i) % 12; // FINANCE starts in December
const finance = areaChart({
  labels: FINANCE.labels,
  series: [
    { name: 'Recettes', values: FINANCE.recettes },
    { name: 'Dépenses', values: FINANCE.depenses },
  ],
  window: 12,
  yFormat: (v) => eur(v, { digits: 1 }),
  valueFormat: (v) => eur(v),
  tipTitle: (i) => `${cap(MONTHS_LONG[monthOf(i)])} ${FINANCE.years[i]}`,
  className: 'area-chart',
});
const finSeg = seg(FINANCE.windows.map((w) => ({ value: w.id, label: w.label })), {
  value: 12,
  size: 'sm',
  onChange: (n) => finance.update({ window: n }, { duration: 750 }),
});

const admissions = hBars(ADMISSIONS_BY_SERVICE);
const heat = heatmap(BED_HEATMAP.values, {
  rows: BED_HEATMAP.days,
  cols: BED_HEATMAP.slots,
  min: BED_HEATMAP.min,
  max: BED_HEATMAP.max,
  tip: (r, c, v) => `<div class="ch-tip-t">${BED_HEATMAP.days[r]} · ${BED_HEATMAP.slots[c]}</div><div class="ch-tip-row"><span>Lits occupés</span><b>${pct(v)}</b></div>`,
});
const readmLegend = h('div.legend');
const readmTotal = READMISSION_CAUSES.reduce((a, c) => a + c.value, 0);
const readm = donut(READMISSION_CAUSES, {
  onHover: (i) => {
    readmLegend.classList.toggle('has-on', i >= 0);
    [...readmLegend.children].forEach((r, k) => r.classList.toggle('is-on', k === i));
  },
});
readm.center.append(h('div.donut-num', null, odometer(pct(7.8, 1))), h('div.donut-lab', null, 'taux global'));
READMISSION_CAUSES.forEach((c) => {
  const col = `var(--${c.color})`;
  readmLegend.append(h('div.legend-row', null, h('span.dot', { style: { '--tone': col } }), h('span', null, c.label), h('b', null, odometer(pct((c.value / readmTotal) * 100)))));
});

const secReports = section('Rapports &', 'analyses', 'Aire à deux séries avec fenêtre glissante, barres horizontales, carte de chaleur en vague, anneau segmenté.', [
  h('div.lab-grid.g4', null, REPORT_KPIS.map((k) =>
    kpiCard(k.label, ICONS[k.icon], odometer(k.display), [delta(odometer(k.delta), { trend: k.trend, good: k.good }), k.compare]),
  )),
  h('div.lab-grid.g-rep', null,
    h('article.card', null,
      head('Recettes et dépenses', { sub: 'Novembre 2026 · données consolidées à 17:40', actions: finSeg }),
      finance,
      h('div.legend-inline', null,
        h('span', null, h('i', { style: { background: 'var(--chart-1)' } }), 'Recettes'),
        h('span', null, h('i', { style: { background: 'var(--chart-3)' } }), 'Dépenses'),
      ),
    ),
    h('article.card', null, head('Admissions par service', { sub: 'Novembre 2026' }), admissions),
  ),
  h('div.lab-grid.g-rep2', null,
    h('article.card', null, head('Occupation des lits', { sub: 'Par jour et par tranche de 2 h' }), heat),
    h('article.card', null, head('Motifs de réhospitalisation'), h('div.donut-wrap', null, readm), readmLegend),
    h('article.card', null, head('Rapports récents', { more: false }),
      h('div.reports', null, RECENT_REPORTS.map((r) =>
        h('div.report-row', null,
          h('span.icon-dot.is-sm', null, icon(ICONS[r.icon] || FileText)),
          h('div', null, h('div', null, r.title), h('small', null, `${r.meta} · ${r.date}`)),
          h('button.kebab', { type: 'button', 'data-hover': '', 'aria-label': 'Télécharger' }, icon(Download)),
        ))),
    ),
  ),
]);

/* ------------------------------------------------------------------------------------------------
 * 5. Patients: monitor vitals (odometers that drift), table rows with initials and sparklines
 * ---------------------------------------------------------------------------------------------- */

const M = MONITOR[0];
const vit = {
  hr: odometer(String(M.vitals.hr)),
  spo2: odometer(String(M.vitals.spo2)),
  nibp: odometer(M.vitals.nibp),
  rr: odometer(String(M.vitals.rr)),
};
const vital = (c, ico, label, odo, unit) =>
  h('div.vital', { style: { '--c': `var(--${c})` } }, h('small', null, icon(ico), label), h('b', null, odo, h('span.unit', null, unit)));
const monitorCard = h('article.card.is-dark', null,
  h('div.card-head', null,
    h('div', null, h('span.mon-live', null, 'EN DIRECT'), h('h3.card-title', null, 'Moniteur patient')),
    h('div.mon-tabs', null, MONITOR.map((m, i) => h('span.mon-tab', { class: i === 0 ? 'is-active' : '' }, h('i', { style: { background: `var(--${m.tone})` } }), m.bed))),
  ),
  h('div.mon-who', null,
    initials(M.name, { size: 2.3, tone: 'glass' }),
    h('div', null, h('b', null, M.name), h('small', null, M.subtitle)),
    h('span.status.is-sm', { class: M.pill }, M.statusLabel),
  ),
  h('div.vitals', null,
    vital('ecg', HeartPulse, 'FC', vit.hr, 'bpm'),
    vital('spo2', Droplet, 'SpO₂', vit.spo2, '%'),
    vital('nibp', Activity, 'PNI', vit.nibp, 'mmHg'),
    vital('resp', Wind, 'FR', vit.rr, '/min'),
  ),
  h('div.mon-foot', null, 'Médecin référent · ', h('b', null, M.referentText), ` · ${dec(M.vitals.temp)}${NNBSP}°C`),
);

let drift = 0;
function driftVitals() {
  const v = M.vitals;
  const j = (x, a) => x + Math.round((Math.random() * 2 - 1) * a);
  vit.hr.set(String(j(v.hr, 2)), { turns: 0, duration: 520 });
  vit.spo2.set(String(Math.min(100, j(v.spo2, 1))), { turns: 0, duration: 520 });
  vit.nibp.set(`${j(v.sys, 2)}/${j(v.dia, 1)}`, { turns: 0, duration: 520 });
  vit.rr.set(String(j(v.rr, 1)), { turns: 0, duration: 520 });
}

const patientRows = PATIENTS.map((p) => {
  const st = PATIENT_STATUS[p.status];
  return h('tr', null,
    h('td', null, h('div.who', null, initials(p.name, { size: 2.1 }), h('div', null, h('b', null, p.name), h('small', null, p.subtitle)))),
    h('td', null, p.service),
    h('td', null, p.room),
    h('td', null, providerById(p.doctor).name),
    h('td', null, h('span.status.is-sm', { class: st.pill }, st.label)),
    h('td', null, sparkArea(p.trend, { color: st.tone === 'danger' ? 'danger' : 'chart-2', area: false, width: 0.11 })),
    h('td', null, p.admittedText),
  );
});
const secPatients = section('Suivi des', 'patients', 'Constantes en direct (odomètres au plus court, sans tour complet), initiales, mini-courbes de tableau.', [
  h('div.lab-grid.g-pat.is-top', null,
    monitorCard,
    h('article.card', null,
      head('Patients', { sub: `${int(PATIENT_TOTALS.active)} patients actifs · ${PATIENT_TOTALS.hospitalised} hospitalisés · ${PATIENT_TOTALS.dischargesToday} sorties prévues aujourd’hui` }),
      h('table.ptable', null,
        h('thead', null, h('tr', null, ['Patient', 'Service', 'Chambre', 'Médecin', 'Statut', 'Constantes', 'Admission'].map((t) => h('th', null, t)))),
        h('tbody', null, patientRows),
      ),
    ),
  ),
]);

/* ------------------------------------------------------------------------------------------------
 * 6. Primitives: odometer sizes and set(), avatar sheet, initials, progress and stars variants, fmt
 * ---------------------------------------------------------------------------------------------- */

const showcase = [
  ['sz1', int(1240)],
  ['sz1', eur(2480000)],
  ['sz2', '121/78'],
  ['sz2', unit(20, 'min')],
  ['sz2', pct(7.8, 1)],
  ['sz3', dec(4.9, 2)],
  ['sz3', unit(14, 'ans')],
  ['sz4', int(3860)],
].map(([cls, text]) => [cls, odometer(text)]);
const randomValues = () => {
  const r = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  return [int(r(900, 1600)), eur(r(1900, 2900) * 1000), `${r(100, 140)}/${r(60, 90)}`, unit(r(8, 35), 'min'), pct(r(40, 120) / 10, 1), dec(r(400, 500) / 100, 2), unit(r(3, 30), 'ans'), int(r(2000, 5000))];
};

const AV_STATUS = ['disponible', 'bloc', 'pause', 'conge', 'absent'];
const avName = (id) => (id === USER.id ? USER.title : (providerById(id) || NIGHT_TEAM.find((n) => n.id === id))?.name || id);

const fmtRows = [
  ['int(1240)', int(1240)],
  ['int(-38, { sign: true })', int(-38, { sign: true })],
  ['dec(4.9, 2)', dec(4.9, 2)],
  ['pct(18)', pct(18)],
  ['pct(6.2, { digits: 1, sign: true })', pct(6.2, { digits: 1, sign: true })],
  ['eur(2480000)', eur(2480000)],
  ['eur(480000)', eur(480000)],
  ['eur(1250)', eur(1250)],
  ['time(…) / range()', `${time('17:41')} · ${range('07:00', '15:00')}`],
  ['dayDate / longDate', `${dayDate(new Date(2026, 10, 16))} · ${longDate(new Date(2026, 10, 16))}`],
  ['monthYear(…, { capitalize })', monthYear(new Date(2026, 10, 16), { capitalize: true })],
  ['duration(79) / ago(12)', `${duration(79)} · ${ago(12)}`],
  ['fr(\'Attention : "test" !\')', fr('Attention : "test" ! L\'équipe...')],
];
const visible = (s) => s.replace(/ /g, '⍽').replace(/ /g, '·');

const secPrimitives = section('Primitives', 'brutes', 'Odomètres à toutes les tailles, set() vers une nouvelle valeur, planche d’avatars, variantes, formats français (⍽ = espace fine insécable).', [
  h('div.lab-grid.g-prim', null,
    h('article.card', null,
      head('Odomètres', { more: false, sub: 'zéro → valeur, puis set() : tours, flou de mouvement, petit rebond' }),
      h('div.odo-show', null, showcase.map(([cls, o]) => h('span', { class: cls }, o))),
      h('div.lab-actions', null,
        h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => randomValues().forEach((v, i) => showcase[i][1].set(v)) }, icon(Shuffle), 'Nouvelles valeurs'),
        h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => showcase.forEach(([, o]) => o.set(o.value === '0' ? '1' : o.value.replace(/\d/g, (d) => String((+d + 1) % 10)), { turns: 0 })) }, icon(Activity), 'Chiffres +1 (au plus court)'),
        h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => showcase.forEach(([, o], i) => { o.reset(); o.play({ delay: i * 60 }); }) }, icon(Play), 'Rejouer'),
      ),
    ),
    h('article.card', null,
      head('Barres de garde et étoiles', { more: false, sub: 'journée 06:00–22:00, repère « maintenant »' }),
      h('div.variants', null,
        h('div.variant', null, h('span', null, 'Avant la garde · 06:40'), progress({ start: '07:00', end: '15:00', now: '06:40' })),
        h('div.variant', null, h('span', null, 'En cours · 11:20'), progress({ start: '07:00', end: '15:00', now: '11:20' })),
        h('div.variant', null, h('span', null, 'Terminée · 17:41'), progress({ start: '07:00', end: '15:00', now: NOW })),
        h('div.variant', null, h('span', null, 'Hors planning'), progress({ off: true, now: NOW })),
        h('div.variant', null, h('span', null, `Valeur simple · ${pct(64)}`), progress({ value: 0.64 })),
        h('div.variant', null, h('span', null, '4,95 · 4,70 · 3,5'), h('div', { style: { display: 'flex', gap: '1.4rem' } }, stars(4.95), stars(4.7), stars(3.5, { size: 1.1 }))),
      ),
    ),
  ),
  h('div.lab-grid', null,
    h('article.card', null,
      head('Avatars', { more: false, sub: 'DiceBear « Notionists » (CC0), générés au build ; anneau de statut + pastille' }),
      h('div.av-sheet', null, AVATAR_IDS.map((id, i) => h('figure', null, avatar(id, { size: 4.4, status: AV_STATUS[i % 5] }), h('figcaption', null, avName(id))))),
      h('div.av-row', null,
        AVATAR_IDS.map((id) => avatar(id, { size: 2.5 })),
        ['accent', 'ok', 'warn', 'danger', 'rose', 'grey'].map((t, i) => initials(PATIENTS[i].name, { size: 2.25, tone: t })),
        h('span', { style: { display: 'inline-flex', gap: '.5rem', padding: '.4rem', borderRadius: '999rem', background: 'var(--monitor-bg)' } }, initials('Marc Duval', { size: 2.25, tone: 'glass' }), initials('Jeanne Lefèvre', { size: 2.25, tone: 'glass' })),
      ),
    ),
  ),
  h('div.lab-grid', null,
    h('article.card', null,
      head('Formats (src/ui/fmt.js)', { more: false }),
      h('table.fmt-table', null, h('tbody', null, fmtRows.map(([code, out]) => h('tr', null, h('td', null, code), h('td', null, out), h('td', null, visible(out)))))),
    ),
  ),
]);

/* ------------------------------------------------------------------------------------------------
 * page, controls, reveal, hover
 * ---------------------------------------------------------------------------------------------- */

function section(a, em, sub, children) {
  const sec = h('section.lab-sec', null,
    h('div.lab-sec-h', null,
      h('div', null, h('h2', null, `${a} `, h('em', null, em)), h('p', null, fr(sub))),
      h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => replay(sec) }, icon(RotateCcw), 'Rejouer'),
    ),
    children,
  );
  return sec;
}

const periodSeg = seg(PERIODS.map((p) => ({ value: p.id, label: p.label })), { value: DEFAULT_PERIOD, size: 'sm', onChange: setPeriod });
const themeBtn = h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: toggleTheme });
function paintThemeBtn() {
  const dark = html.dataset.theme === 'dark';
  themeBtn.replaceChildren(icon(dark ? Sun : Moon), dark ? 'Clair' : 'Sombre');
}
function toggleTheme() {
  if (html.dataset.theme === 'dark') delete html.dataset.theme;
  else html.dataset.theme = 'dark';
  paintThemeBtn();
}
paintThemeBtn();
const driftBtn = h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => {
  if (drift) {
    clearInterval(drift);
    drift = 0;
  } else {
    driftVitals();
    drift = setInterval(driftVitals, 1600);
  }
  driftBtn.classList.toggle('btn-primary', !!drift);
} }, icon(HeartPulse), 'Constantes en direct');

const sections = [secDashboard, secTeam, secServices, secReports, secPatients, secPrimitives];
const main = h('main.lab', null,
  h('div.lab-bar', null,
    h('h1.lab-title', null, 'Vigie · banc d’essai ', h('em', null, 'des composants'), h('small', null, 'concept fictif · données inventées')),
    periodSeg,
    driftBtn,
    themeBtn,
    h('button.btn.btn-sm.btn-primary', { type: 'button', 'data-hover': '', onClick: () => sections.forEach((s) => replay(s)) }, icon(RotateCcw), 'Tout rejouer'),
  ),
  sections,
);
const mount = document.getElementById('lab');
mount.append(h('div.bg'), main);

// The lab's copy of the SPEC §6 build-in: card skeletons (opacity, scale .965, blur 6px) from +100 ms
// staggered 45 ms; card content from +380 ms + 55 ms per card, children 55 ms apart; [data-play]
// inside a child played +120 ms after it appears.
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const running = new WeakMap();
const plays = (el) => [...(el.matches('[data-play]') ? [el] : []), ...el.querySelectorAll('[data-play]')];
function replay(sec, { instant = false } = {}) {
  (running.get(sec) || []).forEach((a) => a.cancel());
  const anims = [];
  running.set(sec, anims);
  for (const p of plays(sec)) if (typeof p.reset === 'function') p.reset();
  if (instant) {
    for (const p of plays(sec)) p.play({ instant: true });
    return;
  }
  if (SHELL) {
    shellReveal(sec);
    return;
  }
  [...sec.querySelectorAll('.card')].forEach((card, i) => {
    const n = Math.min(i, 10);
    anims.push(card.animate([{ opacity: 0, scale: 0.965, filter: 'blur(6px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)' }], { duration: 420, delay: 100 + n * 45, easing: EASE, fill: 'backwards' }));
    [...card.children].forEach((kid, k) => {
      const t = 380 + n * 55 + Math.min(k, 8) * 55;
      anims.push(kid.animate([{ opacity: 0, translate: '0 .4rem', filter: 'blur(4px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }], { duration: 420, delay: t, easing: EASE, fill: 'backwards' }));
      for (const p of plays(kid)) p.play({ delay: t + 120 });
    });
  });
}
sections.forEach((s) => replay(s, { instant: INSTANT }));

// The lab's stand-in for the shell's hover engine: .is-hover on every [data-hover] under the pointer.
let hovered = [];
function hoverAt(target) {
  const next = [];
  for (let n = target; n && n.nodeType === 1; n = n.parentElement) if (n.hasAttribute('data-hover')) next.push(n);
  hovered.forEach((n) => next.includes(n) || n.classList.remove('is-hover'));
  next.forEach((n) => n.classList.add('is-hover'));
  hovered = next;
}
addEventListener('pointermove', (e) => hoverAt(e.target), { passive: true });
document.documentElement.addEventListener('pointerleave', () => hoverAt(null));
if (q.get('hover')) document.querySelectorAll(q.get('hover')).forEach((el) => el.classList.add('is-hover'));
