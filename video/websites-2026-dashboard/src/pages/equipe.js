// Équipe soignante (SPEC §7.2, reference crop/c029.png): « Annuaire de l’équipe soignante ».
//
//   head        title + italic « soignante », the sub of NAV; on the right, stacked: a live search
//               field (name, role, service, status; accent-insensitive; matches are highlighted)
//               and « + Ajouter un soignant » (demo toast)
//   chips       « Tous 7 », then one chip per service; a white thumb slides to the active chip and
//               the counts follow the search. Filtering animates the grid with FLIP: leaving cards
//               shrink and fade, staying cards glide to their new place, entering cards fade in;
//               no result gives a soft empty state with « Réinitialiser les filtres »
//   cards       seven provider cards (3 columns): avatar with status ring, status pill, name, role,
//               service tag, stars + rating, two boxes with odometers, the shift on the day's
//               timeline filled up to ctx.now() (or a dotted bar), a footer with the place and two
//               small actions. Hover: lift
//   right       « Couverture des gardes » (donut + legend; hovering a segment or a legend row
//               highlights the matching cards) and « Prochaine relève » (19:00, live countdown from
//               ctx.now(), the night team, the day shift's progress)
//
// #/equipe?focus=<provider id> scrolls that card into view and rings it (palette, dashboard).
// Tour targets: equipe.search, equipe.clear, equipe.add, equipe.chips, equipe.chip.<all | service>,
// equipe.card.<id>, equipe.message.<id>, equipe.planning.<id>, equipe.empty, equipe.reset,
// equipe.coverage, equipe.donut, equipe.legend.<status>, equipe.relay, equipe.night.
import {
  Search, Plus, X, Clock, CalendarOff, TreePalm, MapPin, MessageCircle, CalendarDays, SearchX, RotateCcw,
} from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { donut, stars, progress } from '../ui/charts.js';
import { avatar } from '../ui/avatars.js';
import { duration, toMinutes } from '../ui/fmt.js';
import {
  PROVIDERS, STATUS, STATUS_ORDER, STATUS_COUNTS, PROVIDER_CHIPS, NIGHT_TEAM, NEXT_HANDOVER,
} from '../data/hospital.js';
import './equipe.css'; // after the ui modules, so the page rules come later in the bundle

const NNBSP = ' ';
const NBSP = ' ';
const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_LEAVE = 'cubic-bezier(.4, 0, .9, .55)';
const EASE_GLIDE = 'cubic-bezier(.25, .9, .3, 1)';

/** Lowercase, without accents: « Pédiatre » and « pediatre » match. One char in, one char out. */
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The text with every match of the (folded) query wrapped in <mark class="eq-hl">. */
function marked(text, q) {
  if (!q) return [text];
  const chars = [...text];
  let flat = '';
  const map = [];
  chars.forEach((c, i) => {
    for (const x of fold(c)) {
      flat += x;
      map.push(i);
    }
  });
  const out = [];
  let last = 0;
  let from = 0;
  for (let k = flat.indexOf(q, from); k >= 0; k = flat.indexOf(q, from)) {
    const a = map[k];
    const b = map[k + q.length - 1] + 1;
    if (a > last) out.push(chars.slice(last, a).join(''));
    out.push(h('mark.eq-hl', chars.slice(a, b).join('')));
    last = b;
    from = k + q.length;
  }
  if (last < chars.length) out.push(chars.slice(last).join(''));
  return out;
}

/** An easing token of style.css (the CSS linear() springs) usable by WAAPI, or the fallback. */
const easings = new Map();
function easing(name, fallback = EASE_OUT) {
  if (!easings.has(name)) {
    let v = getComputedStyle(document.documentElement).getPropertyValue(name).trim().replace(/\s+/g, ' ');
    try {
      document.createElement('i').animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1, easing: v || fallback }).cancel();
    } catch {
      v = '';
    }
    easings.set(name, v || fallback);
  }
  return easings.get(name);
}

/** A small bar filled to `frac` (legend rows): zero state, play() wipes it in. */
function meter(frac) {
  const fill = h('i.eq-meter-fill', { style: { '--w': String(frac) } });
  const el = h('span.eq-meter.is-zero', { 'data-play': '', 'aria-hidden': 'true' }, fill);
  let anim = null;
  let played = false;
  el.play = ({ delay = 0, instant = false } = {}) => {
    if (played) return el;
    played = true;
    el.classList.remove('is-zero');
    if (!instant) {
      anim = fill.animate(
        [{ clipPath: 'inset(0 100% 0 0 round 999rem)' }, { clipPath: 'inset(0 0% 0 0 round 999rem)' }],
        { duration: 760, delay, easing: EASE_OUT, fill: 'backwards' },
      );
    }
    return el;
  };
  el.reset = () => {
    if (anim) anim.cancel();
    played = false;
    el.classList.add('is-zero');
    return el;
  };
  return el;
}

// Places too long for the footer of a card (the data keeps the full name).
const SHORT_PLACE = { rousseau: 'Laboratoire' }; // the same word as the dashboard's « Équipe de garde »

const state = new WeakMap();

export default {
  id: 'equipe',

  render(ctx) {
    const page = ctx.page;
    const now0 = ctx.now();

    /* ---------------------------------------------------------------- filter state */
    let dept = 'all';
    let query = '';
    let queryTimer = 0;
    const hay = new Map(PROVIDERS.map((p) => [p.id, fold([p.name, p.role, p.department, STATUS[p.status].label].join(' '))]));
    const matches = (p, q = query) => !q || hay.get(p.id).includes(q);

    /* ---------------------------------------------------------------- head */
    const input = h('input', {
      type: 'search',
      placeholder: 'Rechercher un nom, un rôle, un service',
      'aria-label': 'Rechercher un soignant',
      autocomplete: 'off',
      spellcheck: 'false',
      onInput: () => onQuery(),
      // Échap: the first clears the field, the second leaves it (so the keys 1–7, T, I, P work
      // again); Entrée leaves it too, keeping the results
      onKeydown: (e) => {
        if (e.key === 'Escape') {
          if (input.value) {
            input.value = '';
            onQuery({ now: true });
          } else input.blur();
        } else if (e.key === 'Enter') input.blur();
      },
    });
    const clearBtn = h('button.eq-clear', {
      type: 'button',
      'data-hover': '',
      'aria-label': 'Effacer la recherche',
      tabIndex: -1,
      onClick: (e) => {
        e.preventDefault();
        input.value = '';
        onQuery({ now: true });
        input.focus({ preventScroll: true });
      },
    }, icon(X, { stroke: 2.2 }));
    const search = h('label.input.eq-search', icon(Search), input, clearBtn);
    const add = h('button.btn.btn-primary.eq-add', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(Plus, { stroke: 2.2 }), 'Ajouter un soignant');
    ctx.register('equipe.search', search);
    ctx.register('equipe.clear', clearBtn);
    ctx.register('equipe.add', add);

    const head = pageHead({
      title: page.title,
      em: page.em,
      sub: page.sub,
      aside: h('div.eq-head-side', { 'data-cascade': '' }, search, add),
    });

    /* ---------------------------------------------------------------- chips */
    const thumb = h('span.eq-thumb');
    const thumbWrap = h('span.eq-thumb-wrap', { 'aria-hidden': 'true' }, thumb);
    const chips = PROVIDER_CHIPS.map((c) => {
      const count = odometer(String(c.count), { duration: 560 });
      const b = h('button.chip.eq-chip', {
        type: 'button',
        'data-hover': '',
        'data-chip': c.id,
        'aria-pressed': c.id === dept ? 'true' : 'false',
        class: { 'is-active': c.id === dept },
        onClick: () => setDept(c.id),
      }, c.label, h('span.count', count));
      ctx.register('equipe.chip.' + c.id, b);
      return { c, b, count, n: c.count };
    });
    const strip = h('div.chips.eq-chips', { role: 'group', 'aria-label': 'Filtrer par service' }, thumbWrap, chips.map((x) => x.b));
    ctx.register('equipe.chips', strip);

    function placeThumb(animate) {
      const b = (chips.find((x) => x.c.id === dept) || chips[0]).b;
      const w = thumbWrap.clientWidth;
      if (!w || !b.offsetWidth) return;
      const l = b.offsetLeft - thumbWrap.offsetLeft;
      const r = w - l - b.offsetWidth;
      if (!animate) thumb.style.transition = 'none';
      thumb.style.clipPath = `inset(0 ${r}px 0 ${l}px round 999px)`;
      if (!animate) {
        thumb.getBoundingClientRect();
        thumb.style.transition = '';
      }
    }

    function setDept(id) {
      if (id === dept) return;
      dept = id;
      for (const { c, b } of chips) {
        b.classList.toggle('is-active', c.id === id);
        b.setAttribute('aria-pressed', c.id === id ? 'true' : 'false');
      }
      placeThumb(true);
      applyFilter();
    }

    /* ---------------------------------------------------------------- provider cards */
    const items = PROVIDERS.map((p, i) => {
      const st = STATUS[p.status];
      const av = avatar(p.avatar, { size: 4.5, status: p.status });
      av.classList.add('eq-av');
      // the pill and the tag are inline-flex: their text lives in one span, so a highlight never splits a word
      const pillText = h('span', st.label);
      const tagText = h('span', p.department);
      const pill = h('span.status.is-sm.is-white.eq-pill', { class: st.pill }, pillText);
      const name = h('h3.eq-name', p.name);
      const role = h('p.eq-role', p.role);
      const tag = h('span.tag.eq-tag', tagText);
      const bar = p.shift
        ? progress({ start: p.shift.start, end: p.shift.end, now: now0 })
        : progress({ off: true, now: now0 });
      const shiftIcon = p.shift ? Clock : p.status === 'conge' ? TreePalm : CalendarOff;
      const message = h('button.kebab.eq-act', {
        type: 'button', 'data-hover': '', 'aria-label': 'Envoyer un message', 'data-tip': 'Envoyer un message', onClick: () => ctx.toast(),
      }, icon(MessageCircle));
      const planning = h('button.kebab.eq-act', {
        type: 'button', 'data-hover': '', 'aria-label': 'Voir le planning', 'data-tip': 'Voir le planning', onClick: () => ctx.toast(),
      }, icon(CalendarDays));
      const card = h('section.card.eq-card', { 'data-hover': '', 'data-id': p.id, 'data-order': 2 + i, 'aria-label': p.name },
        h('div.eq-top', av, pill),
        h('div.eq-id', name, role),
        h('div.eq-meta', tag, stars(p.rating), h('span.eq-rating', odometer(p.ratingText))),
        h('div.eq-boxes',
          h('div.eq-box', h('span.eq-box-label', 'Patients aujourd’hui'), h('span.eq-box-value', odometer(p.patientsText))),
          h('div.eq-box', h('span.eq-box-label', 'Expérience'), h('span.eq-box-value', odometer(p.experienceText)))),
        h('div.eq-shift', { class: { 'is-off': !p.shift } },
          h('div.eq-shift-label', icon(shiftIcon), h('span', p.shiftText)),
          bar),
        h('div.eq-foot',
          h('span.eq-loc', icon(MapPin), h('span', SHORT_PLACE[p.id] || p.location)),
          message, planning));
      const cell = h('div.eq-cell', card);
      ctx.register('equipe.card.' + p.id, card);
      ctx.register('equipe.message.' + p.id, message);
      ctx.register('equipe.planning.' + p.id, planning);
      return { p, st, card, cell, name, role, tagText, pillText, bar, anims: [], leaving: false };
    });

    const emptyText = h('p.eq-empty-text');
    const reset = h('button.btn.btn-sm.eq-reset', { type: 'button', 'data-hover': '', onClick: () => resetFilters() },
      icon(RotateCcw), 'Réinitialiser les filtres');
    const empty = h('div.eq-empty', { 'data-reveal': 'none', hidden: true, role: 'status' },
      h('span.icon-dot.eq-empty-icon', icon(SearchX)),
      h('p.eq-empty-title', 'Aucun soignant trouvé'),
      emptyText,
      reset);
    ctx.register('equipe.empty', empty);
    ctx.register('equipe.reset', reset);
    let emptyAnim = null;

    const grid = h('div.eq-grid', items.map((it) => it.cell), empty);

    /* ---------------------------------------------------------------- search, highlights, counts */
    function paint() {
      for (const it of items) {
        it.name.replaceChildren(...marked(it.p.name, query));
        it.role.replaceChildren(...marked(it.p.role, query));
        it.tagText.replaceChildren(...marked(it.p.department, query));
        it.pillText.replaceChildren(...marked(it.st.label, query));
      }
      for (const x of chips) {
        const n = PROVIDERS.filter((p) => matches(p) && (x.c.id === 'all' || p.departmentId === x.c.id)).length;
        x.b.classList.toggle('is-empty', n === 0);
        if (n !== x.n) {
          x.n = n;
          x.count.set(String(n), { turns: 0, duration: 520 });
        }
      }
    }

    function onQuery({ now = false } = {}) {
      query = fold(input.value.trim().replace(/\s+/g, ' '));
      search.classList.toggle('has-value', input.value.length > 0);
      paint();
      clearTimeout(queryTimer);
      if (now) applyFilter();
      else queryTimer = ctx.timeout(applyFilter, 130);
    }

    function resetFilters() {
      input.value = '';
      query = '';
      search.classList.remove('has-value');
      paint();
      if (dept !== 'all') setDept('all');
      else applyFilter();
    }

    function applyFilter() {
      clearTimeout(queryTimer);
      const next = new Set(PROVIDERS.filter((p) => matches(p) && (dept === 'all' || p.departmentId === dept)).map((p) => p.id));
      if (!next.size) {
        const raw = input.value.trim();
        const chip = chips.find((x) => x.c.id === dept);
        emptyText.textContent = (raw ? `Aucun résultat pour «${NNBSP}${raw}${NNBSP}»` : 'Aucun résultat')
          + (dept !== 'all' && chip ? ` en ${chip.c.label.toLowerCase()}.` : '.');
      }
      relayout(next);
    }

    /* ---------------------------------------------------------------- FLIP */
    function endLeave(it) {
      it.leaving = false;
      it.cell.hidden = true;
      it.cell.classList.remove('is-leaving');
      for (const k of ['position', 'left', 'top', 'width', 'height']) it.cell.style.removeProperty(k);
      for (const a of it.anims) a.cancel();
      it.anims = [];
    }

    function relayout(next) {
      // First: where every shown card is now (mid-animation included)
      const gb = grid.getBoundingClientRect();
      const first = new Map();
      for (const it of items) if (!it.cell.hidden) first.set(it, it.cell.getBoundingClientRect());
      const wasEmpty = !empty.hidden;
      for (const it of items) {
        if (it.leaving) endLeave(it);
        for (const a of it.anims) a.cancel();
        it.anims = [];
      }
      if (emptyAnim) emptyAnim.cancel();

      const leaving = [];
      const staying = [];
      const entering = [];
      for (const it of items) {
        const shown = !it.cell.hidden;
        const show = next.has(it.p.id);
        if (shown && !show) leaving.push(it);
        else if (shown && show) staying.push(it);
        else if (!shown && show) entering.push(it);
      }
      // the leaving cards leave the flow where they stand, the others reflow at once
      for (const it of leaving) {
        const r = first.get(it);
        const w = it.cell.offsetWidth;
        const hh = it.cell.offsetHeight;
        it.leaving = true;
        it.cell.classList.add('is-leaving');
        Object.assign(it.cell.style, {
          position: 'absolute',
          left: `${r.left + r.width / 2 - gb.left - w / 2}px`,
          top: `${r.top + r.height / 2 - gb.top - hh / 2}px`,
          width: `${w}px`,
          height: `${hh}px`,
        });
      }
      for (const it of entering) it.cell.hidden = false;
      empty.hidden = next.size > 0;

      // Last + Invert + Play (a long glide gets no overshoot: 3 % of 40rem would read as a misalignment)
      const glide = EASE_GLIDE;
      for (const it of staying) {
        const a = first.get(it);
        const b = it.cell.getBoundingClientRect();
        const dx = a.left - b.left;
        const dy = a.top - b.top;
        if (Math.abs(dx) + Math.abs(dy) < 1) continue;
        it.anims.push(it.cell.animate(
          [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
          { duration: 640, easing: glide },
        ));
      }
      for (const it of leaving) {
        const o = { duration: 300, easing: EASE_LEAVE, fill: 'forwards' };
        it.anims.push(it.cell.animate([{ transform: 'scale(1)' }, { transform: 'scale(.86)' }], o));
        const fade = it.card.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(6px)' }], o);
        it.anims.push(fade);
        fade.finished.then(() => { if (it.leaving) endLeave(it); }, () => {});
      }
      const d0 = leaving.length ? 150 : 0;
      entering.forEach((it, i) => {
        const delay = d0 + i * 55;
        it.anims.push(it.cell.animate(
          [{ transform: 'translateY(.9rem) scale(.93)' }, { transform: 'translateY(0) scale(1)' }],
          { duration: 620, delay, easing: easing('--spring'), fill: 'backwards' },
        ));
        it.anims.push(it.card.animate(
          [{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0px)' }],
          { duration: 440, delay, easing: EASE_OUT, fill: 'backwards' },
        ));
      });
      if (!empty.hidden && !wasEmpty) {
        emptyAnim = empty.animate(
          [{ opacity: 0, transform: 'translateY(.6rem) scale(.97)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }],
          { duration: 520, delay: d0 + 40, easing: EASE_OUT, fill: 'backwards' },
        );
      }
    }

    /* ---------------------------------------------------------------- coverage */
    const legend = h('div.eq-legend', { 'data-cascade': '' });
    const rows = STATUS_ORDER.map((k, i) => {
      const st = STATUS[k];
      const row = h('div.eq-leg-row', {
        'data-hover': '',
        'data-status': k,
        style: { '--tone': st.color },
        onPointerenter: () => cov.highlight(i),
        onPointerleave: () => cov.highlight(-1),
      },
      h('span.dot'),
      h('span.eq-leg-label', st.label),
      h('b.eq-leg-count', odometer(String(STATUS_COUNTS[k]))),
      meter(STATUS_COUNTS[k] / PROVIDERS.length));
      ctx.register('equipe.legend.' + k, row);
      return row;
    });
    legend.append(...rows);

    function highlightStatus(i) {
      const k = i >= 0 ? STATUS_ORDER[i] : null;
      rows.forEach((r, j) => r.classList.toggle('is-on', j === i));
      legend.classList.toggle('has-on', !!k);
      grid.classList.toggle('has-status', !!k);
      for (const it of items) it.cell.classList.toggle('is-status', it.p.status === k);
    }
    const cov = donut(
      STATUS_ORDER.map((k) => ({ value: STATUS_COUNTS[k], color: STATUS[k].tone, label: STATUS[k].label })),
      { onHover: highlightStatus, className: 'eq-donut' },
    );
    cov.center.append(
      h('div.eq-donut-num', odometer(String(PROVIDERS.length))),
      h('div.eq-donut-lab', 'soignants'),
    );
    const coverage = h('section.card.eq-cov', { 'data-order': 1 },
      h('div.card-head',
        h('h2.card-title', 'Couverture des gardes'),
        h('div.card-actions', h('span.status.ok.is-sm.is-live', 'En direct'))),
      h('div.eq-donut-wrap', cov),
      legend);
    ctx.register('equipe.coverage', coverage);
    ctx.register('equipe.donut', cov);

    /* ---------------------------------------------------------------- next handover */
    const handover = toMinutes(NEXT_HANDOVER.time);
    const minutesLeft = (d) => {
      const m = d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60 + d.getMilliseconds() / 60000;
      return (((handover - m) % 1440) + 1440) % 1440;
    };
    const countdown = (d) => duration(Math.ceil(minutesLeft(d) - 1e-6));
    const inOdo = odometer(countdown(now0));
    const dayBar = progress({ start: '07:00', end: NEXT_HANDOVER.time, now: now0, from: '07:00', to: NEXT_HANDOVER.time, className: 'eq-day-bar' });
    // the stack sits at the right edge of the screen: the tooltips open to the left (the shared tip is not clamped)
    const stack = h('div.eq-stack', NIGHT_TEAM.map((n) =>
      h('span.eq-stack-item', { 'data-hover': '', 'data-tip': `${n.name} · ${n.role}`, 'data-tip-pos': 'left' },
        avatar(n.avatar, { size: 2.35 }))));
    const relay = h('section.card.eq-relay', { 'data-order': 9 },
      h('div.card-head',
        h('div', h('h2.card-title', NEXT_HANDOVER.label), h('p.card-sub', `Équipe de nuit · ${NIGHT_TEAM.length} soignants`)),
        h('div.card-actions', h('span.status.ok.is-sm', 'Confirmée'))),
      h('div.eq-relay-body',
        h('div',
          h('div.eq-relay-time', odometer(NEXT_HANDOVER.time)),
          h('div.eq-relay-in', `dans${NBSP}`, h('b', inOdo))),
        stack),
      h('div.eq-relay-day',
        dayBar,
        h('div.eq-relay-scale', h('span', 'Garde de jour · 07:00'), h('span', `Relève · ${NEXT_HANDOVER.time}`))));
    ctx.register('equipe.relay', relay);
    ctx.register('equipe.night', stack);

    /* ---------------------------------------------------------------- page */
    const root = h('div.eq',
      head,
      h('div.eq-layout',
        h('div.eq-main',
          h('div.eq-filters', { 'data-order': 0 }, strip),
          grid),
        h('div.eq-side', coverage, relay)));

    state.set(root, {
      items,
      strip,
      placeThumb,
      tick: () => {
        const d = ctx.now();
        inOdo.set(countdown(d), { turns: 0, duration: 650 });
        dayBar.setNow(d);
        for (const it of items) it.bar.setNow(d);
      },
    });
    return root;
  },

  mount(el, ctx) {
    const s = state.get(el);
    if (!s) return undefined;

    // the white thumb under the active chip (and after any resize of the strip)
    s.placeThumb(false);
    const ro = new ResizeObserver(() => s.placeThumb(false));
    ro.observe(s.strip);
    ctx.onCleanup(() => ro.disconnect());

    // live: the countdown and the « now » markers follow the fictional clock, minute by minute
    let minute = Math.floor(ctx.now().getTime() / 60000);
    ctx.interval(() => {
      const m = Math.floor(ctx.now().getTime() / 60000);
      if (m === minute) return;
      minute = m;
      s.tick();
    }, 1000);

    // #/equipe?focus=<provider id>: bring the card into view and ring it
    const it = s.items.find((x) => x.p.id === ctx.params.focus);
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
