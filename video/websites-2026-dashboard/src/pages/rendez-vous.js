// « Rendez-vous » (SPEC §7.5, short version): « Agenda du jour ».
//
//   head          title + italic « jour »; the sub's « 12 à confirmer » rolls down with the
//                 confirmations; « Exporter » and « Nouveau rendez-vous » (demo toasts)
//   Aujourd’hui   a vertical timeline of the end of the day (seven appointments of the data and two
//                 evening slots): time, rail, type, patient, unit, doctor, status (Terminé · En cours ·
//                 À venir). The appointment in progress at ctx.now() is highlighted (pulsing pill,
//                 elapsed bar, « encore 19 min ») and a thin red « now » line sits right under it;
//                 statuses, the bar and the line follow the clock. A click on an appointment opens a
//                 small menu (its doctor opens #/equipe?focus=<id>)
//   À confirmer   the count (odometer) and five requests with « Confirmer »: the button turns green,
//                 the row slides out, the next request comes in, the count, the sub and the sidebar
//                 badge roll down (ctx.badge). The confirmations survive a visit to another page
//   Cette semaine appointments booked per day (miniBars, today in deep indigo, a tip per day)
//
// Tour targets: rendez-vous.timeline, rendez-vous.now, rendez-vous.row.<id>, rendez-vous.pending,
// rendez-vous.count, rendez-vous.confirm.first, rendez-vous.week, rendez-vous.export, rendez-vous.new.
import {
  Baby, BriefcaseMedical, CalendarClock, CalendarRange, Check, CircleCheck, ClipboardCheck, Download,
  Plus, ScanLine, Stethoscope,
} from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { miniBars } from '../ui/charts.js';
import { avatar } from '../ui/avatars.js';
import { DAYS, DAYS_LONG, MONTHS, MONTHS_LONG, NBSP, NDASH, duration, int, time, toMinutes } from '../ui/fmt.js';
import { AGENDA, providerById } from '../data/hospital.js';
import './rendez-vous.css'; // after the ui modules, so the page rules come later in the bundle

const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_IN = 'cubic-bezier(.55, 0, .85, .3)';
const SHOWN = 5; // requests visible in « À confirmer »

/** The four units of the agenda (tone of the stripe and the legend, icon when no doctor is named). */
const UNIT = {
  consultations: { tone: 'accent', team: 'Consultations', icon: Stethoscope },
  imagerie: { tone: 'warn', team: 'Équipe d’imagerie', icon: ScanLine },
  bloc2: { tone: 'danger', team: 'Équipe du bloc', icon: BriefcaseMedical },
  pediatrie: { tone: 'ok', team: 'Pédiatrie', icon: Baby },
};
const unitLabel = (id) => (AGENDA.columns.find((c) => c.id === id) || { label: id }).label;

// « Aujourd’hui »: the end of the fictional day (17:41), seven appointments of the data plus two
// evening slots that only this page shows (all fictional).
const DAY_IDS = ['a17', 'a21', 'a06', 'a22', 'a07', 'a14', 'a08'];
const EVENING = [
  { id: 'x01', col: 'imagerie', start: '18:15', end: '18:45', type: 'IRM lombaire', patient: 'M. Faivre' },
  { id: 'x02', col: 'pediatrie', start: '18:30', end: '19:00', type: 'Consultation', patient: 'Léo, 5 ans', doctor: 'girard' },
];
const TIMELINE = [...DAY_IDS.map((id) => AGENDA.appointments.find((a) => a.id === id)).filter(Boolean), ...EVENING]
  .sort((a, b) => toMinutes(a.start) - toMinutes(b.start));

// « Cette semaine »: appointments booked per day, Monday first (today = the data's 124).
const WEEK = [AGENDA.total, 132, 118, 127, 109, 41, 16];

// Requests confirmed during this visit of the demo (kept when the page is left and opened again).
const confirmed = new Set();
const pendingLeft = () => AGENDA.pending.filter((p) => !confirmed.has(p.id));

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export default {
  id: 'rendez-vous',

  render(ctx) {
    const page = ctx.page;
    const now0 = ctx.now();
    const off = () => ctx.signal.aborted;
    const delay = (ms) => new Promise((r) => ctx.timeout(r, ms));

    /* ---------------------------------------------------------------- head */
    const subCount = odometer(String(pendingLeft().length), { zero: false });
    const subTail = h('span.rdv-sub-tail');
    const setSub = (n) => {
      if (n > 0) {
        if (!subTail.contains(subCount)) subTail.replaceChildren(subCount, ' à confirmer');
        subCount.set(String(n), { turns: 0, duration: 650 });
      } else {
        subTail.replaceChildren('tout est confirmé');
        subTail.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 380, easing: EASE_OUT });
      }
    };
    if (pendingLeft().length) subTail.append(subCount, ' à confirmer');
    else subTail.append('tout est confirmé');

    const exportBtn = h('button.btn', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(Download), 'Exporter');
    const newBtn = h('button.btn.btn-primary.rdv-new', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(Plus, { stroke: 2.2 }), 'Nouveau rendez-vous');
    ctx.register('rendez-vous.export', exportBtn);
    ctx.register('rendez-vous.new', newBtn);

    const head = pageHead({
      title: page.title,
      em: page.em,
      sub: h('span', `${int(AGENDA.total)} rendez-vous aujourd’hui · `, subTail),
      actions: [exportBtn, newBtn],
    });

    /* ---------------------------------------------------------------- Aujourd’hui */
    const rows = TIMELINE.map((a) => {
      const unit = UNIT[a.col] || UNIT.consultations;
      const doc = a.doctor ? providerById(a.doctor) : null;
      const s = toMinutes(a.start);
      const e = toMinutes(a.end);
      const pill = h('span.status.is-sm.rdv-pill');
      const left = h('span.rdv-left');
      const fill = h('i');
      const ev = h('button.rdv-ev', {
        type: 'button',
        'data-hover': '',
        'aria-label': `${a.start}, ${a.type}, ${a.patient}, ${unitLabel(a.col)}`,
      },
      h('span.rdv-ev-main', h('b', a.type), h('small', h('span', a.patient), left)),
      h('span.rdv-unit', h('i.dot'), unitLabel(a.col)),
      h('span.rdv-doc',
        doc ? avatar(doc.avatar, { size: 1.75, alt: '' }) : h('span.icon-dot.is-sm', icon(unit.icon)),
        h('span', doc ? `Dr${NBSP}${doc.lastName}` : unit.team)),
      pill,
      h('span.rdv-prog', { 'aria-hidden': 'true' }, fill));
      const el = h('div.rdv-row', { role: 'listitem', 'data-id': a.id, style: { '--tone': `var(--${unit.tone})` } },
        h('div.rdv-when', h('b', a.start), h('small', duration(e - s))),
        h('div.rdv-rail', { 'aria-hidden': 'true' }, h('span.rdv-node', icon(Check, { stroke: 3 }))),
        ev);
      ev.addEventListener('click', () => {
        ctx.menu(ev, [
          { label: 'Ouvrir le rendez-vous', value: 'open', icon: CalendarClock },
          doc ? { label: `Voir Dr${NBSP}${doc.lastName} dans l’équipe`, value: 'doc', icon: Stethoscope } : null,
          { label: 'Reporter', value: 'move', icon: CalendarRange },
        ].filter(Boolean), {
          align: 'end',
          width: 18,
          onSelect: (v) => (v === 'doc' ? ctx.navigate('equipe', { focus: doc.id }) : ctx.toast()),
        });
      });
      ctx.register('rendez-vous.row.' + a.id, ev);
      return { a, el, pill, left, fill, s, e, state: null };
    });

    const nowTime = h('span', time(now0));
    const nowLine = h('div.rdv-now', { 'aria-hidden': 'true' },
      h('span.rdv-now-pill', nowTime),
      h('span.rdv-now-rail', h('i')),
      h('span.rdv-now-line'));
    const timeline = h('div.rdv-tl', { role: 'list', 'data-cascade': '' }, rows.map((r) => r.el));
    ctx.register('rendez-vous.timeline', timeline);
    ctx.register('rendez-vous.now', nowLine);

    const PILL = {
      done: { cls: 'grey', label: 'Terminé' },
      live: { cls: 'info', label: 'En cours' },
      next: { cls: 'is-white', label: 'À venir' },
    };
    function updateDay() {
      const nowD = ctx.now();
      const m = toMinutes(nowD);
      let firstNext = null;
      for (const r of rows) {
        const st = m < r.s ? 'next' : m < r.e ? 'live' : 'done';
        if (st === 'next' && !firstNext) firstNext = r;
        if (st !== r.state) {
          r.state = st;
          r.el.classList.remove('is-done', 'is-live', 'is-next');
          r.el.classList.add('is-' + st);
          r.pill.className = `status is-sm rdv-pill ${PILL[st].cls}` + (st === 'live' ? ' is-pulse' : '');
          r.pill.textContent = PILL[st].label;
        }
        if (st === 'live') {
          r.fill.style.transform = `scaleX(${Math.min(1, Math.max(0.02, (m - r.s) / (r.e - r.s))).toFixed(4)})`;
          r.left.textContent = ` · encore ${duration(Math.max(1, Math.ceil(r.e - m)))}`;
        } else if (r.left.textContent) r.left.textContent = '';
      }
      // the « now » line sits right before the first appointment still to come
      const ref = firstNext ? firstNext.el : null;
      if (nowLine.parentNode !== timeline || nowLine.nextElementSibling !== ref) timeline.insertBefore(nowLine, ref);
      let after = false;
      for (const node of timeline.children) {
        if (node === nowLine) after = true;
        else node.classList.toggle('is-after', after);
      }
      nowTime.textContent = time(nowD);
    }
    updateDay();
    ctx.interval(updateDay, 10000);

    const legend = h('div.rdv-legend', AGENDA.columns.map((c) =>
      h('span.rdv-legend-item', { style: { '--tone': `var(--${(UNIT[c.id] || UNIT.consultations).tone})` } }, h('i.dot'), c.label)));
    const today = h('section.card.rdv-today', { 'data-order': 0 },
      h('div.card-head',
        h('span.icon-dot', icon(CalendarClock)),
        h('div', h('h2.card-title', 'Aujourd’hui'),
          h('p.card-sub', `${cap(DAYS_LONG[now0.getDay()])} ${now0.getDate()} ${MONTHS_LONG[now0.getMonth()]} · ${TIMELINE[0].start}${NDASH}${TIMELINE[TIMELINE.length - 1].end}`)),
        h('div.card-actions', legend)),
      timeline);

    /* ---------------------------------------------------------------- À confirmer */
    const count = odometer(String(pendingLeft().length));
    ctx.register('rendez-vous.count', count);
    const list = h('div.rdv-reqs', { role: 'list', 'data-cascade': '' });
    const foot = h('p.rdv-reqs-foot');
    const allSet = h('div.rdv-allset', { role: 'status' },
      h('span.icon-dot.rdv-allset-icon', icon(CircleCheck, { stroke: 2 })),
      h('b', 'Tout est confirmé'),
      h('small', 'Aucune demande en attente.'));
    let shown = [];
    let queue = Promise.resolve();

    function shortDay(day) {
      const m = /^(\S+) (\d+) \S+$/.exec(day); // « mer. 18 nov. » -> « mer. 18 »
      return m ? `${m[1]} ${m[2]}` : day;
    }

    function request(p) {
      const [day, at] = p.when.split(' · ');
      const btn = h('button.btn.btn-sm.rdv-confirm', { type: 'button', 'data-hover': '' }, 'Confirmer');
      const el = h('div.rdv-req', { role: 'listitem', 'data-id': p.id },
        h('span.rdv-req-date', h('small', shortDay(day)), h('b', at || '')),
        h('span.rdv-req-main', h('b', p.type), h('small', `${p.patient} · ${p.service}`)),
        btn);
      const item = { p, el, btn, busy: false };
      btn.addEventListener('click', () => confirm(item));
      return item;
    }

    function registerFirst() {
      const first = shown.find((x) => !x.busy);
      if (first) ctx.register('rendez-vous.confirm.first', first.btn);
    }

    function paintFoot() {
      // requests still waiting that are not in the list yet
      const rest = AGENDA.pending.filter((p) => !confirmed.has(p.id) && !shown.some((x) => x.p === p)).length;
      foot.textContent = rest > 1 ? `+${NBSP}${rest} autres demandes cette semaine`
        : rest === 1 ? `+${NBSP}1 autre demande cette semaine` : shown.length ? 'Toutes les demandes sont affichées' : '';
      allSet.hidden = shown.length > 0;
      registerFirst();
    }

    function confirm(item) {
      if (item.busy || off()) return;
      item.busy = true;
      confirmed.add(item.p.id);
      item.btn.classList.add('is-ok');
      item.btn.replaceChildren(icon(Check, { stroke: 2.6 }), 'Confirmé');
      item.btn.setAttribute('aria-disabled', 'true');
      item.btn.animate([{ transform: 'scale(.9)' }, { transform: 'scale(1.06)', offset: 0.55 }, { transform: 'scale(1)' }],
        { duration: 420, easing: EASE_OUT });
      registerFirst();
      queue = queue.then(() => delay(380)).then(() => leave(item));
    }

    async function leave(item) {
      if (off()) return;
      const n = pendingLeft().length;
      count.set(String(n), { turns: 0, duration: 700 });
      setSub(n);
      ctx.badge('rendez-vous', n);
      const out = item.el.animate(
        [{ transform: 'translateX(0)', opacity: 1, filter: 'blur(0)' }, { transform: 'translateX(2.4rem)', opacity: 0, filter: 'blur(4px)' }],
        { duration: 340, easing: EASE_IN, fill: 'forwards' },
      );
      await out.finished.catch(() => {});
      if (off()) return;
      // First (the rows that stay), then the change, then Invert + Play
      const others = shown.filter((x) => x !== item);
      const first = new Map(others.map((x) => [x, x.el.getBoundingClientRect().top]));
      item.el.remove();
      shown = others;
      const nextP = AGENDA.pending.find((p) => !confirmed.has(p.id) && !shown.some((x) => x.p.id === p.id));
      let entering = null;
      if (nextP && shown.length < SHOWN) {
        entering = request(nextP);
        list.insertBefore(entering.el, allSet);
        shown.push(entering);
      }
      for (const x of others) {
        const dy = first.get(x) - x.el.getBoundingClientRect().top;
        if (Math.abs(dy) > 0.5) {
          x.el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }], { duration: 560, easing: EASE_OUT });
        }
      }
      if (entering) {
        entering.el.animate(
          [{ opacity: 0, transform: 'translateY(.9rem)', filter: 'blur(5px)' }, { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' }],
          { duration: 500, delay: 160, easing: EASE_OUT, fill: 'backwards' },
        );
      }
      paintFoot();
      if (!shown.length) {
        allSet.animate([{ opacity: 0, transform: 'scale(.94)', filter: 'blur(5px)' }, { opacity: 1, transform: 'scale(1)', filter: 'blur(0)' }],
          { duration: 520, easing: EASE_OUT });
      }
    }

    for (const p of pendingLeft().slice(0, SHOWN)) {
      const it = request(p);
      shown.push(it);
      list.append(it.el);
    }
    list.append(allSet);
    paintFoot();

    const pending = h('section.card.rdv-pending', { 'data-order': 1 },
      h('div.card-head',
        h('span.icon-dot', icon(ClipboardCheck)),
        h('div', h('h2.card-title', 'À confirmer'), h('p.card-sub', 'Demandes de rendez-vous en attente')),
        h('div.card-actions', h('span.rdv-count', count))),
      list,
      foot);
    ctx.register('rendez-vous.pending', pending);
    // keep the sidebar badge in step with the list (also if the page is left in the middle of a confirmation)
    ctx.onCleanup(() => ctx.badge('rendez-vous', pendingLeft().length));

    /* ---------------------------------------------------------------- Cette semaine */
    const dow = (now0.getDay() + 6) % 7; // 0 = Monday
    const monday = new Date(now0.getFullYear(), now0.getMonth(), now0.getDate() - dow);
    const days = WEEK.map((v, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return { d, v, today: i === dow };
    });
    const sunday = days[6].d;
    const weekRange = monday.getMonth() === sunday.getMonth()
      ? `${monday.getDate()}${NDASH}${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`
      : `${monday.getDate()} ${MONTHS[monday.getMonth()]}${NDASH}${sunday.getDate()} ${MONTHS[sunday.getMonth()]}`;
    const bars = miniBars(days.map((x) => x.v), { tones: days.map((x) => (x.today ? 'deep' : 'light')), className: 'rdv-bars' });
    bars.querySelectorAll('.ch-mb-col').forEach((col, i) => {
      const x = days[i];
      col.setAttribute('data-tip', `${x.today ? 'Aujourd’hui' : cap(DAYS[x.d.getDay()])} ${x.d.getDate()} ${MONTHS[x.d.getMonth()]} · ${int(x.v)} rendez-vous`);
      col.classList.toggle('is-today', x.today);
    });
    const week = h('section.card.rdv-week', { 'data-order': 2 },
      h('div.card-head',
        h('span.icon-dot', icon(CalendarRange)),
        h('div', h('h2.card-title', 'Cette semaine'), h('p.card-sub', `${weekRange} · rendez-vous planifiés`)),
        h('div.card-actions', h('span.rdv-week-total', odometer(int(WEEK.reduce((a, b) => a + b, 0)))))),
      h('div.rdv-week-body',
        bars,
        h('div.rdv-days', days.map((x) => h('span', { class: { 'is-today': x.today } }, DAYS[x.d.getDay()])))));
    ctx.register('rendez-vous.week', week);

    return h('div.rdv',
      head,
      h('div.rdv-grid',
        today,
        h('div.rdv-side', pending, week)));
  },

  mount(el, ctx) {
    // the sidebar badge always tells the same count as the list
    ctx.badge('rendez-vous', pendingLeft().length);
  },
};
