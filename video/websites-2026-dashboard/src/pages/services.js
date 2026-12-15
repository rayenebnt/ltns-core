// Services (SPEC §7.3, reference crop/c061.png, zoom/dep_top.png, zoom/dep_cards.png):
// « Vue d’ensemble des services ».
//
//   head      title + italic « services », the sub of NAV; on the right a « Trier » menu (Par défaut,
//             Occupation, Attente, Nom): the department cards glide to their new places (FLIP)
//   KPIs      four cards: Services 6 (2 au-dessus de 85 %), Lits occupés 149 (sur 190 · 78 %),
//             Soignants en poste 135 (↗ 4 % depuis la relève), Attente moyenne 20 min (6 % plus rapide).
//             Hovering one points at what it sums up in the cards below: the two services above 85 %
//             (the others step back), or the « Lits », « En poste » or « Attente » row of every card
//   cards     the six departments (3 columns): accent icon tile, name, location (rich(): « 3ᵉ étage »),
//             kebab menu (Voir le service, Planning des gardes, Exporter: demo toast); occupancy ring
//             (orange from 80 %, indigo below) with the % rolling in its centre; rows Lits / En poste /
//             Attente; status pill (Chargé / Confortable); footer: the head of department and the
//             week's occupancy line. Hover: lift.
//             The cards do not navigate (a card is a whole service: sending it to the team directory
//             would surprise). The head of department is the link: a button with an arrow that opens
//             #/equipe?focus=<provider id>, the directory with that doctor's card ringed.
//   live      « mis à jour en direct »: every 7–11 s a patient moves from one service to another (the
//             total stays 149) or a waiting time changes by a minute. Both rings sweep, the numbers
//             roll, today's point of the week line moves and a « +1 » / « −1 » floats up. The moves
//             stay in bands that keep every colour, pill and KPI true (Orthopédie never moves). The
//             sequence is seeded: every visit (every take, every P tour) replays the same moves.
//
// #/services?focus=<department id> rings that card. Tour targets: the list in TOUR below.
import {
  Hospital, BedDouble, Users, Timer, Clock, ArrowUpRight, EllipsisVertical, Eye, CalendarDays, Download,
  ArrowUpDown, ChevronDown, HeartPulse, Brain, Baby, Bone, Ambulance, Ribbon, Activity,
} from 'lucide';
import { h, icon, pageHead, rich } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { ringGauge, sparkArea } from '../ui/charts.js';
import { avatar } from '../ui/avatars.js';
import { int, pct, NNBSP, NBSP } from '../ui/fmt.js';
import { DEPARTMENTS, DEPARTMENT_TOTALS } from '../data/hospital.js';
import './services.css'; // after the ui modules, so the page rules come later in the bundle

/*
 * Tour targets (ctx.register, or data-tour on the menu items that exist while their menu is open):
 *   services.sort                         « Trier » button: opens the sort menu
 *   services.sort.<defaut|occupation|attente|nom>   its items: the cards glide to the new order
 *   services.kpi.<services|beds|staff|wait>         KPI cards: hover points at what they sum up
 *   services.card.<department id>         department card: hover lifts it
 *   services.card.<department id>.menu    its kebab: opens « Voir le service / Planning des gardes / Exporter »
 *   services.menu.<voir|planning|export>  the items of that menu: demo toast
 *   services.card.<department id>.head    head of department: opens #/equipe?focus=<provider id>
 *   services.card.<department id>.trend   week line: tooltip « Occupation sur 7 jours »
 */

const ICONS = { HeartPulse, Brain, Baby, Bone, Ambulance, Ribbon };
const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_GLIDE = 'cubic-bezier(.3, .95, .3, 1)';
const T = DEPARTMENT_TOTALS;

const SORTS = [
  { id: 'defaut', label: 'Par défaut', button: 'Trier' },
  { id: 'occupation', label: 'Occupation', hint: 'la plus haute d’abord' },
  { id: 'attente', label: 'Attente', hint: 'la plus longue d’abord' },
  { id: 'nom', label: 'Nom', hint: 'A–Z' },
];

/**
 * The bed counts a live move may reach for a department: within ±2 of today's figure, and only
 * where its colour (≥ 80 %), its pill and the « au-dessus de 85 % » count stay what the page says.
 */
function bedBand(d) {
  const ok = (u) => u >= 0 && u <= d.beds.total
    && (u / d.beds.total >= 0.8) === (d.occupancy >= 0.8)
    && (u / d.beds.total > 0.85) === (d.occupancy > 0.85);
  let lo = d.beds.used;
  let hi = d.beds.used;
  while (lo > d.beds.used - 2 && ok(lo - 1)) lo--;
  while (hi < d.beds.used + 2 && ok(hi + 1)) hi++;
  return [lo, hi];
}
const WAIT_SUM = DEPARTMENTS.reduce((a, d) => a + d.wait, 0); // 121: the average rounds to 20
const WAIT_SUM_BAND = [WAIT_SUM - 2, WAIT_SUM + 1]; // the average stays « 20 min »

/** Text that swaps with a short blur (and the box that holds it follows its new width). */
function swapText(el, text, { box = null } = {}) {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  const tok = (el._swap = {});
  const out = el.animate(
    [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(3px)' }],
    { duration: 130, easing: 'cubic-bezier(.55, 0, .85, .3)', fill: 'forwards' },
  );
  out.onfinish = () => {
    if (el._swap !== tok) return;
    const w0 = box ? box.getBoundingClientRect().width : 0;
    if (box && box._morph) box._morph.cancel();
    el.textContent = text;
    out.cancel();
    if (box) {
      const w1 = box.getBoundingClientRect().width;
      if (Math.abs(w1 - w0) > 0.5) {
        box.classList.add('svc-morphing');
        const a = (box._morph = box.animate([{ width: `${w0}px` }, { width: `${w1}px` }], { duration: 420, easing: EASE_OUT }));
        a.onfinish = () => {
          if (box._morph !== a) return;
          box._morph = null;
          box.classList.remove('svc-morphing');
        };
      }
    }
    el.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 320, easing: EASE_OUT });
  };
}

const state = new WeakMap();

/**
 * A small seeded generator (mulberry32): the live changes replay the same sequence on every visit,
 * so every take (and every P tour) meets the same moves at the same moments.
 */
const seeded = (a) => () => {
  a = (a + 0x6D2B79F5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export default {
  id: 'services',

  render(ctx) {
    const page = ctx.page;
    const rnd = seeded(20261116); // the live changes (see mount): the same sequence on every visit

    /* ---------------------------------------------------------------- department cards */
    const grid = h('div.svc-grid');

    const items = DEPARTMENTS.map((d, i) => {
      const p = d.headProvider;
      const band = bedBand(d);
      const week = d.week.slice();
      // a calm line, as in the reference: the domain is padded (and covers every value a live move
      // may reach); its glow lives in services.css (it follows the tone and the theme)
      const lo = Math.min(...week, Math.round((band[0] / d.beds.total) * 100));
      const hi = Math.max(...week, Math.round((band[1] / d.beds.total) * 100));

      const ring = ringGauge(d.occupancy, { color: d.tone, track: '--svc-track', className: 'svc-ring' });
      const pctOdo = odometer(d.occupancyText);
      ring.center.append(h('div.svc-ring-num', pctOdo), h('div.svc-ring-lab', 'occupé'));

      const bedsOdo = odometer(int(d.beds.used));
      const staffOdo = odometer(int(d.staff.on));
      const waitOdo = odometer(int(d.wait));
      const row = (key, ic, label, odo, rest) => h('div.svc-row', { 'data-k': key },
        icon(ic),
        h('span.svc-row-label', label),
        h('span.svc-row-val', odo, h('small', rest)));
      const bedsRow = row('beds', BedDouble, 'Lits', bedsOdo, `/${int(d.beds.total)}`);
      const staffRow = row('staff', Users, 'En poste', staffOdo, `/${int(d.staff.total)}`);
      const waitRow = row('wait', Clock, 'Attente', waitOdo, `${NBSP}min`);

      const spark = sparkArea(week, {
        color: d.tone, area: false, glow: false, width: 0.2, min: lo - 22, max: hi + 6, className: 'svc-spark',
      });
      const trend = h('div.svc-trend', { 'data-hover': '', 'data-tip': `Occupation sur 7${NBSP}jours`, role: 'img', 'aria-label': `Occupation sur 7${NBSP}jours` }, spark);

      const kebab = h('button.kebab.svc-kebab', {
        type: 'button', 'data-hover': '', 'aria-label': `Options · ${d.name}`, 'aria-haspopup': 'menu', 'aria-expanded': 'false',
        onClick: () => openCardMenu(kebab),
      }, icon(EllipsisVertical));

      const headBtn = h('button.svc-head', {
        type: 'button',
        'data-hover': '',
        'aria-label': `${p.name}, chef de service${NNBSP}: voir dans l’équipe soignante`,
        onClick: () => ctx.navigate('equipe', { focus: p.id }),
      },
      avatar(p.avatar, { size: 2.15, status: p.status, ring: false, alt: '' }),
      h('span.svc-head-text', h('small', 'Chef de service'), h('b', p.name)),
      h('span.svc-head-go', { 'aria-hidden': 'true' }, icon(ArrowUpRight, { stroke: 2.2 })));

      const card = h('section.card.svc-dep', {
        'data-hover': '', 'data-id': d.id, 'data-tone': d.tone, 'aria-label': d.name,
        style: { '--svc-tone': `var(--${d.tone})` },
      },
      h('div.svc-dep-head',
        h('span.icon-dot.is-accent.is-tile.svc-dep-icon', icon(ICONS[d.icon] || Activity, { stroke: 1.9 })),
        h('div.svc-dep-id', h('h3.svc-dep-name', d.name), h('p.svc-dep-loc', rich(d.location))),
        kebab),
      h('div.svc-dep-body', { 'data-cascade': '' },
        h('div.svc-ring-wrap', ring),
        h('div.svc-rows', { 'data-cascade': '' },
          bedsRow, staffRow, waitRow,
          h('div.svc-pill-row', h('span.status.is-sm.svc-pill', { class: d.pill }, d.loadLabel)))),
      h('div.svc-dep-foot', headBtn, trend));

      const cell = h('div.svc-cell', { class: { 'is-high': d.occupancy > 0.85 } }, card);
      grid.append(cell);

      ctx.register(`services.card.${d.id}`, card);
      ctx.register(`services.card.${d.id}.menu`, kebab);
      ctx.register(`services.card.${d.id}.head`, headBtn);
      ctx.register(`services.card.${d.id}.trend`, trend);

      return {
        d, i, card, cell, ring, pctOdo, bedsOdo, waitOdo, spark, bedsRow, week, band,
        beds: d.beds.used, wait: d.wait, flip: null,
      };
    });

    function openCardMenu(btn) {
      const pop = ctx.menu(btn, [
        { label: 'Voir le service', value: 'voir', icon: Eye },
        { label: 'Planning des gardes', value: 'planning', icon: CalendarDays },
        { label: 'Exporter', value: 'export', icon: Download },
      ], { align: 'end', width: 13.5, className: 'svc-menu', onSelect: () => ctx.toast() });
      if (pop) {
        const values = ['voir', 'planning', 'export'];
        pop.querySelectorAll('.menu-item').forEach((b, k) => b.setAttribute('data-tour', `services.menu.${values[k]}`));
      }
    }

    /* ---------------------------------------------------------------- KPI cards */
    // hovering a KPI points at what it sums up in the department cards (grid[data-focus])
    const setFocus = (k) => {
      if (k) grid.dataset.focus = k;
      else delete grid.dataset.focus;
    };
    const kpi = (key, focus, { label, ic, tone, value, unitText, foot }) => {
      const card = h('section.card.svc-kpi', {
        'data-hover': '', 'data-kpi': key,
        onPointerenter: () => setFocus(focus),
        onPointerleave: () => setFocus(null),
      },
      h('div.card-head',
        h('span.icon-dot.svc-kpi-icon', { class: tone }, icon(ic)),
        h('h2.card-title.svc-kpi-label', label)),
      h('div.kpi-value.svc-kpi-value', value, unitText ? h('span.kpi-unit', unitText) : null),
      h('div.kpi-foot.svc-kpi-foot', foot));
      ctx.register(`services.kpi.${key}`, card);
      return card;
    };
    const strong = (text) => h('b.svc-strong', odometer(text));
    const kpis = h('div.svc-kpis',
      kpi('services', 'high', {
        label: 'Services', ic: Hospital, tone: 'is-accent',
        value: odometer(int(T.count)),
        foot: [strong(int(T.above85)), h('span', `au-dessus de ${pct(85)} d’occupation`)],
      }),
      kpi('beds', 'beds', {
        label: 'Lits occupés', ic: BedDouble, tone: 'svc-ic-plain',
        value: odometer(int(T.beds.used)),
        foot: [h('span', `sur ${int(T.beds.total)} ·`), strong(pct(T.occupancyPct)), h('span', 'au total')],
      }),
      kpi('staff', 'staff', {
        label: 'Soignants en poste', ic: Users, tone: 'svc-ic-ok',
        value: odometer(int(T.staff)),
        foot: [h('span.kpi-delta.up', icon(ArrowUpRight, { stroke: 2.2 }), odometer(pct(T.staffDelta))), h('span', 'depuis la relève')],
      }),
      kpi('wait', 'wait', {
        label: 'Attente moyenne', ic: Timer, tone: 'svc-ic-warn',
        value: odometer(int(T.wait)), unitText: 'min',
        foot: [strong(pct(T.waitFaster)), h('span', 'plus rapide que la semaine dernière')],
      }));

    /* ---------------------------------------------------------------- sort (head) */
    let sortKey = 'defaut';
    const sortLabel = h('span.svc-sort-label', { 'data-text': SORTS[0].button }, SORTS[0].button);
    const sortBtn = h('button.btn.svc-sort', {
      type: 'button', 'data-hover': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'aria-label': 'Trier les services',
      onClick: () => {
        const pop = ctx.menu(sortBtn, SORTS.map((s) => ({ label: s.label, value: s.id, hint: s.hint, checked: s.id === sortKey })), {
          align: 'end', width: 17, className: 'svc-sort-menu', onSelect: (id) => setSort(id),
        });
        if (pop) pop.querySelectorAll('.menu-item').forEach((b, k) => b.setAttribute('data-tour', `services.sort.${SORTS[k].id}`));
      },
    }, icon(ArrowUpDown), sortLabel, icon(ChevronDown, { className: 'svc-chev' }));
    ctx.register('services.sort', sortBtn);

    const byKey = {
      occupation: (a, b) => b.beds / b.d.beds.total - a.beds / a.d.beds.total,
      attente: (a, b) => b.wait - a.wait,
      nom: (a, b) => a.d.name.localeCompare(b.d.name, 'fr'),
    };
    function setSort(key) {
      if (key === sortKey || !SORTS.some((s) => s.id === key)) return;
      sortKey = key;
      const s = SORTS.find((x) => x.id === key);
      swapText(sortLabel, s.button || s.label, { box: sortBtn });
      sortBtn.classList.toggle('is-sorted', key !== 'defaut');
      const cmp = byKey[key];
      relayout(items.slice().sort((a, b) => (cmp ? cmp(a, b) : 0) || a.i - b.i));
    }

    // FLIP: every cell glides from where it is drawn now (mid-glide included) to its new place
    function relayout(order) {
      const first = new Map(items.map((it) => [it, it.cell.getBoundingClientRect()]));
      for (const it of items) {
        if (it.flip) it.flip.cancel();
        it.flip = null;
      }
      for (const it of order) grid.append(it.cell);
      order.forEach((it, k) => {
        const a = first.get(it);
        const b = it.cell.getBoundingClientRect();
        const dx = a.left - b.left;
        const dy = a.top - b.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) return;
        const anim = it.cell.animate([
          { transform: `translate(${dx}px, ${dy}px) scale(1)` },
          { transform: `translate(${dx * 0.42}px, ${dy * 0.42}px) scale(.965)`, offset: 0.42 },
          { transform: 'translate(0, 0) scale(1)' },
        ], { duration: 760, delay: k * 28, easing: EASE_GLIDE, fill: 'backwards' });
        it.flip = anim;
        anim.onfinish = () => { if (it.flip === anim) it.flip = null; };
      });
    }

    /* ---------------------------------------------------------------- live */
    // « +1 » / « −1 » pops up just left of the beds figure, drifts up and fades (each segment has its
    // own easing: an easing on the whole iteration would start the fade after a third of the time)
    function bump(it, delta) {
      const tag = h('span.svc-bump', { 'aria-hidden': 'true' }, int(delta, { sign: true }));
      it.bedsRow.querySelector('.svc-row-val').append(tag);
      const a = tag.animate([
        { opacity: 0, transform: 'translateY(.4rem) scale(.6)', easing: 'cubic-bezier(.34, 1.4, .64, 1)' },
        { opacity: 1, transform: 'translateY(0) scale(1)', offset: 0.2, easing: 'linear' },
        { opacity: 1, transform: 'translateY(-.3rem) scale(1)', offset: 0.72, easing: 'cubic-bezier(.5, 0, .75, 0)' },
        { opacity: 0, transform: 'translateY(-.8rem) scale(.94)' },
      ], { duration: 1900 });
      a.onfinish = () => tag.remove();
    }

    function moveBed(it, delta) {
      it.beds += delta;
      const occ = it.beds / it.d.beds.total;
      it.bedsOdo.set(int(it.beds), { turns: 0, duration: 620 });
      it.pctOdo.set(pct(occ * 100), { turns: 0, duration: 700 });
      it.ring.update(occ);
      it.week[it.week.length - 1] = Math.round(occ * 100); // today's point
      it.spark.update(it.week.slice(), { duration: 900 });
      bump(it, delta);
    }

    /** A patient moves from one service to another: the total (149) does not change. */
    function transfer() {
      const from = items.filter((it) => it.beds - 1 >= it.band[0]);
      if (!from.length) return false;
      // the emergency department sends most of them
      const er = from.find((it) => it.d.id === 'urgences');
      const src = er && rnd() < 0.45 ? er : from[Math.floor(rnd() * from.length)];
      const to = items.filter((it) => it !== src && it.beds + 1 <= it.band[1]);
      if (!to.length) return false;
      const dst = to[Math.floor(rnd() * to.length)];
      moveBed(src, -1);
      ctx.timeout(() => moveBed(dst, +1), 420);
      return true;
    }

    /** A waiting time changes by a minute (the average stays 20 min). */
    function driftWait() {
      const sum = items.reduce((a, it) => a + it.wait, 0);
      const opts = [];
      for (const it of items) {
        for (const dw of [-1, 1]) {
          const w = it.wait + dw;
          if (Math.abs(w - it.d.wait) <= 2 && sum + dw >= WAIT_SUM_BAND[0] && sum + dw <= WAIT_SUM_BAND[1]) opts.push([it, dw]);
        }
      }
      if (!opts.length) return false;
      const [it, dw] = opts[Math.floor(rnd() * opts.length)];
      it.wait += dw;
      it.waitOdo.set(int(it.wait), { turns: 0, duration: 620 });
      return true;
    }

    /* ---------------------------------------------------------------- page */
    const root = h('div.svc',
      pageHead({ title: page.title, em: page.em, sub: page.sub, actions: [sortBtn] }),
      kpis,
      grid);

    state.set(root, { items, transfer, driftWait, rnd });
    return root;
  },

  mount(el, ctx) {
    const s = state.get(el);
    if (!s) return undefined;

    // live: the first move once the page has settled, then every 7–11 s (2 moves for 1 wait change)
    let next = performance.now() + 5200;
    let n = 0;
    ctx.interval(() => {
      const now = performance.now();
      if (document.hidden || now < next) return;
      next = now + 7000 + s.rnd() * 4000;
      if (n++ % 3 === 2) s.driftWait() || s.transfer();
      else s.transfer() || s.driftWait();
    }, 400);

    // #/services?focus=<department id>: bring the card into view and ring it
    const it = s.items.find((x) => x.d.id === ctx.params.focus);
    if (it) {
      ctx.timeout(() => {
        const sc = el.closest('[data-scroller]');
        if (sc) {
          const r = it.card.getBoundingClientRect();
          const b = sc.getBoundingClientRect();
          const pad = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.5;
          if (r.top < b.top + pad || r.bottom > b.bottom - pad) {
            const top = sc.scrollTop + (r.top - b.top) - (b.height - r.height) / 2;
            sc.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
          }
        }
        it.card.classList.add('is-focus-ring');
        ctx.timeout(() => it.card.classList.remove('is-focus-ring'), 5200);
      }, 650);
    }
    return () => state.delete(el);
  },
};
