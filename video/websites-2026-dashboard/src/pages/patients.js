// « Patients » (SPEC §7.6, short version): « Suivi des patients ».
//
//   head      title + italic « patients », the sub of NAV, « Nouvelle admission » (demo toast)
//   KPIs      one narrow card: patients actifs 3 860, hospitalisés 149, sorties prévues 38 (odometers)
//   table     one wide glass card: a segmented filter « Tous · Hospitalisés · Ambulatoire · Sortie
//             prévue » (with counts that follow the search), a live search (name, service, room,
//             doctor, reason; accent-insensitive; matches highlighted), « Exporter » (demo toast).
//             Columns: patient (initials, « 64 ans · H »), service, chambre, médecin, statut,
//             admission. Filtering animates the rows (FLIP: leaving rows fade out where they stand,
//             the others glide, entering rows fade in); the body keeps the height of the ten rows,
//             so the card never jumps. A click on a row opens its menu (dossier, the doctor's card in
//             #/equipe, a new appointment in #/rendez-vous)
//
// #/patients?focus=<patient id> (the ⌘K palette) scrolls to that row and pulses it (accent background).
// Tour targets: patients.kpis, patients.table, patients.seg, patients.seg.<all | hospitalise |
// ambulatoire | sortie>, patients.search, patients.export, patients.add, patients.row.<patient id>,
// patients.menu.<patient id>, patients.empty, patients.reset.
import {
  Ambulance, ArrowUpRight, Baby, BedDouble, Bone, Brain, CalendarPlus, ChevronLeft, ChevronRight, DoorOpen,
  Download, EllipsisVertical, FileText, HeartPulse, Ribbon, RotateCcw, Search, SearchX, Stethoscope,
  UserPlus, Users, X,
} from 'lucide';
import { h, icon, pageHead, seg } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { avatar, initials } from '../ui/avatars.js';
import { NBSP, NNBSP, int, time, toMinutes } from '../ui/fmt.js';
import {
  DEPARTMENTS, PATIENTS, PATIENT_FILTERS, PATIENT_STATUS, PATIENT_TOTALS, STATS,
} from '../data/hospital.js';
import './patients.css'; // after the ui modules, so the page rules come later in the bundle

const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const EASE_LEAVE = 'cubic-bezier(.4, 0, .9, .55)';
const DEPT_ICON = { HeartPulse, Brain, Baby, Bone, Ambulance, Ribbon };

/** Lowercase, without accents: « Hélène » and « helene » match. One char in, one char out. */
const fold = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The text with every match of the (folded) query wrapped in <mark class="pat-hl">. */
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
    out.push(h('mark.pat-hl', chars.slice(a, b).join('')));
    last = b;
    from = k + q.length;
  }
  if (last < chars.length) out.push(chars.slice(last).join(''));
  return out;
}

const inFilter = (p, f) => f === 'all'
  || (f === 'hospitalise' && p.kind === 'hospitalise')
  || (f === 'ambulatoire' && p.kind === 'ambulatoire')
  || (f === 'sortie' && !!p.dischargeToday);

export default {
  id: 'patients',

  render(ctx) {
    const page = ctx.page;
    const now0 = ctx.now();

    /* ---------------------------------------------------------------- head */
    const add = h('button.btn.btn-primary', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(UserPlus, { stroke: 2 }), 'Nouvelle admission');
    ctx.register('patients.add', add);
    const head = pageHead({ title: page.title, em: page.em, sub: page.sub, actions: [add] });

    /* ---------------------------------------------------------------- KPIs */
    const inRea = PATIENTS.filter((p) => /^RÉA/.test(p.room)).length;
    // the next discharge still to come today (the stays of the data, from ctx.now())
    const m0 = toMinutes(now0);
    const nextOut = PATIENTS.filter((p) => p.dischargeToday)
      .flatMap((p) => p.timeline.filter((t) => t.label === 'Sortie' && t.time && t.upcoming))
      .map((t) => t.time)
      .filter((t) => toMinutes(t) >= m0)
      .sort((a, b) => toMinutes(a) - toMinutes(b))[0];
    const kpi = (ic, label, value, foot) =>
      h('div.pat-kpi',
        h('span.icon-dot', icon(ic)),
        h('div.pat-kpi-body',
          h('span.pat-kpi-label', label),
          h('div.pat-kpi-row', h('span.pat-kpi-value', odometer(value)), h('span.pat-kpi-foot', foot))));
    const kpis = h('section.card.pat-kpis', { 'data-order': 0 },
      h('div.pat-kpi-grid', { 'data-cascade': '' },
        kpi(Users, 'Patients actifs', int(PATIENT_TOTALS.active),
          [h('span.kpi-delta.up', icon(ArrowUpRight, { stroke: 2.2 }), STATS.mois.patients.deltaText), ' sur 30 jours']),
        kpi(BedDouble, 'Hospitalisés', int(PATIENT_TOTALS.hospitalised),
          [h('span.dot.danger'), ` dont ${inRea} en réanimation`]),
        kpi(DoorOpen, 'Sorties prévues', int(PATIENT_TOTALS.dischargesToday),
          nextOut ? ['aujourd’hui · prochaine à ', h('b', time(nextOut))] : 'aujourd’hui')));
    ctx.register('patients.kpis', kpis);

    /* ---------------------------------------------------------------- filter and search state */
    let filter = 'all';
    let query = '';
    let queryTimer = 0;
    const hay = new Map(PATIENTS.map((p) => [p.id, fold([
      p.name, p.service, p.room, p.doctorProvider.name, p.reason, PATIENT_STATUS[p.status].label,
    ].join(' '))]));
    const matches = (p, q = query) => !q || hay.get(p.id).includes(q);

    // segmented filter, each option with its count (rolls when the search changes it)
    const counts = new Map();
    const segEl = seg(PATIENT_FILTERS.map((f) => {
      const n = PATIENTS.filter((p) => inFilter(p, f.id)).length;
      const odo = odometer(String(n), { zero: false });
      counts.set(f.id, { odo, n });
      return { value: f.id, label: [f.label, h('span.pat-seg-count', odo)] };
    }), {
      value: filter,
      label: 'Filtrer les patients',
      className: 'pat-seg',
      onChange: (v) => {
        filter = v;
        apply();
      },
    });
    ctx.register('patients.seg', segEl);
    segEl.querySelectorAll('.seg-btn').forEach((b) => ctx.register('patients.seg.' + b.dataset.value, b));

    const input = h('input', {
      type: 'search',
      placeholder: 'Rechercher un patient…',
      'aria-label': 'Rechercher un patient',
      autocomplete: 'off',
      spellcheck: 'false',
      onInput: () => onQuery(),
      onKeydown: (e) => {
        // Échap empties the field, a second Échap leaves it (the page shortcuts work again)
        if (e.key === 'Escape') {
          if (input.value) {
            input.value = '';
            onQuery({ now: true });
          } else input.blur();
        }
      },
    });
    const clearBtn = h('button.pat-clear', {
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
    const search = h('label.input.pat-search', icon(Search), input, clearBtn);
    const exportBtn = h('button.btn', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() }, icon(Download), 'Exporter');
    ctx.register('patients.search', search);
    ctx.register('patients.export', exportBtn);

    /* ---------------------------------------------------------------- rows */
    const COLS = ['Patient', 'Service', 'Chambre', 'Médecin', 'Statut', 'Admission'];
    const thead = h('div.pat-tr.pat-thead', { role: 'row' },
      COLS.map((c) => h('span.pat-th', { role: 'columnheader' }, c)),
      h('span.pat-th', { role: 'columnheader', 'aria-label': 'Actions' }));

    const items = PATIENTS.map((p) => {
      const st = PATIENT_STATUS[p.status];
      const doc = p.doctorProvider;
      const dept = DEPARTMENTS.find((d) => d.id === p.departmentId);
      const adm = p.timeline[0] && p.timeline[0].label === 'Admission' ? p.timeline[0].time : '';
      const name = h('b', p.name);
      const svc = h('span', p.service);
      const room = h('span.pat-room', p.room);
      const docName = h('span.pat-doc-name', doc.name);
      const act = h('button.kebab.pat-act', {
        type: 'button', 'data-hover': '', 'aria-label': `Actions pour ${p.name}`, 'aria-haspopup': 'menu',
      }, icon(EllipsisVertical));
      const row = h('div.pat-tr.pat-row', { role: 'row', 'data-hover': '', 'data-id': p.id, 'aria-label': p.name },
        h('span.pat-td.pat-who', { role: 'cell' },
          initials(p.name, { size: 2.3 }),
          h('span.pat-who-txt', name, h('small', p.subtitle))),
        h('span.pat-td.pat-svc', { role: 'cell' }, dept && DEPT_ICON[dept.icon] ? icon(DEPT_ICON[dept.icon]) : null, svc),
        h('span.pat-td', { role: 'cell' }, room),
        h('span.pat-td.pat-doc', { role: 'cell' }, avatar(doc.avatar, { size: 1.9, alt: '' }), docName),
        h('span.pat-td', { role: 'cell' }, h('span.status.is-sm', { class: st.pill }, st.label)),
        h('span.pat-td.pat-adm', { role: 'cell' }, h('b', p.admittedText), adm ? h('small', `à ${adm}`) : null),
        h('span.pat-td.pat-act-cell', { role: 'cell' }, act));
      // a click anywhere on the row opens its menu, a second click closes it. A press outside the menu
      // closes it first (the popover listens in the capture phase, before this row), so its onClose
      // stamps the time; a press on the ⋮ leaves it open and ctx.menu() toggles it closed.
      let wasOpen = false;
      let closedAt = -1e9;
      row.addEventListener('pointerdown', () => {
        wasOpen = act.classList.contains('is-open') || performance.now() - closedAt < 120;
      });
      row.addEventListener('click', () => {
        const closedByPress = wasOpen && !act.classList.contains('is-open');
        wasOpen = false;
        if (closedByPress) return;
        ctx.menu(act, [
          { label: 'Ouvrir le dossier', value: 'file', icon: FileText },
          { label: `Voir Dr${NBSP}${doc.lastName} dans l’équipe`, value: 'doc', icon: Stethoscope },
          { label: 'Planifier un rendez-vous', value: 'rdv', icon: CalendarPlus },
        ], {
          align: 'end',
          width: 18,
          onSelect: (v) => (v === 'doc' ? ctx.navigate('equipe', { focus: doc.id }) : v === 'rdv' ? ctx.navigate('rendez-vous') : ctx.toast()),
          onClose: () => { closedAt = performance.now(); },
        });
      });
      ctx.register('patients.row.' + p.id, row);
      ctx.register('patients.menu.' + p.id, act);
      return { p, st, row, name, svc, room, docName, anims: [], leaving: false };
    });

    const emptyText = h('p.pat-empty-text');
    const reset = h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => resetFilters() },
      icon(RotateCcw), 'Réinitialiser les filtres');
    const empty = h('div.pat-empty', { 'data-reveal': 'none', hidden: true, role: 'status' },
      h('span.icon-dot.pat-empty-icon', icon(SearchX)),
      h('p.pat-empty-title', 'Aucun patient trouvé'),
      emptyText,
      reset);
    ctx.register('patients.empty', empty);
    ctx.register('patients.reset', reset);
    const tbody = h('div.pat-tbody', { role: 'rowgroup', 'data-cascade': '' }, items.map((it) => it.row), empty);

    const shownCount = odometer(String(PATIENTS.length), { zero: false });
    const shownWord = h('span', 'patients');
    const pager = (ic, label) => h('button.kebab.pat-page', {
      type: 'button', 'data-hover': '', 'aria-label': label, 'data-tip': label, onClick: () => ctx.toast(),
    }, icon(ic));
    const tfoot = h('div.pat-tfoot',
      h('span.pat-tfoot-count', 'Affichage de ', h('b', shownCount), NBSP, shownWord, ` sur ${int(PATIENT_TOTALS.active)}`),
      h('span.pat-pager', pager(ChevronLeft, 'Page précédente'), pager(ChevronRight, 'Page suivante')));

    const table = h('section.card.pat-card', { 'data-order': 1 },
      h('div.pat-tools', segEl, h('span.spacer'), search, exportBtn),
      h('div.pat-table', { role: 'table', 'aria-label': 'Patients suivis', 'data-cascade': '' },
        h('div', { role: 'rowgroup' }, thead),
        tbody),
      tfoot);
    ctx.register('patients.table', table);

    /* ---------------------------------------------------------------- search, highlights, counts */
    function paint() {
      for (const it of items) {
        it.name.replaceChildren(...marked(it.p.name, query));
        it.svc.replaceChildren(...marked(it.p.service, query));
        it.room.replaceChildren(...marked(it.p.room, query));
        it.docName.replaceChildren(...marked(it.p.doctorProvider.name, query));
      }
      for (const f of PATIENT_FILTERS) {
        const c = counts.get(f.id);
        const n = PATIENTS.filter((p) => matches(p) && inFilter(p, f.id)).length;
        if (n !== c.n) {
          c.n = n;
          c.odo.set(String(n), { turns: 0, duration: 520 });
        }
      }
    }

    function onQuery({ now = false } = {}) {
      query = fold(input.value.trim().replace(/\s+/g, ' '));
      search.classList.toggle('has-value', input.value.length > 0);
      paint();
      clearTimeout(queryTimer);
      if (now) apply();
      else queryTimer = ctx.timeout(apply, 130);
    }

    function resetFilters() {
      input.value = '';
      query = '';
      search.classList.remove('has-value');
      paint();
      filter = 'all';
      segEl.set('all');
      apply();
    }

    let lastShown = PATIENTS.length;
    function apply() {
      clearTimeout(queryTimer);
      const next = new Set(PATIENTS.filter((p) => matches(p) && inFilter(p, filter)).map((p) => p.id));
      if (!next.size) {
        const raw = input.value.trim();
        const label = (PATIENT_FILTERS.find((f) => f.id === filter) || {}).label;
        emptyText.textContent = (raw ? `Aucun résultat pour «${NNBSP}${raw}${NNBSP}»` : 'Aucun résultat')
          + (filter !== 'all' && label ? ` dans «${NNBSP}${label}${NNBSP}».` : '.');
      }
      if (next.size !== lastShown) {
        lastShown = next.size;
        shownCount.set(String(next.size), { turns: 0, duration: 520 });
        shownWord.textContent = next.size > 1 ? 'patients' : 'patient';
      }
      relayout(next);
    }

    /* ---------------------------------------------------------------- FLIP */
    function endLeave(it) {
      it.leaving = false;
      it.row.hidden = true;
      it.row.classList.remove('is-leaving');
      for (const k of ['position', 'left', 'right', 'top']) it.row.style.removeProperty(k);
      for (const a of it.anims) a.cancel();
      it.anims = [];
    }

    function relayout(next) {
      const bodyTop = tbody.getBoundingClientRect().top;
      const first = new Map();
      for (const it of items) if (!it.row.hidden) first.set(it, it.row.getBoundingClientRect().top);
      const wasEmpty = !empty.hidden;
      for (const it of items) {
        if (it.leaving) endLeave(it);
        for (const a of it.anims) a.cancel();
        it.anims = [];
      }
      const leaving = [];
      const staying = [];
      const entering = [];
      for (const it of items) {
        const shown = !it.row.hidden;
        const show = next.has(it.p.id);
        if (shown && !show) leaving.push(it);
        else if (shown && show) staying.push(it);
        else if (!shown && show) entering.push(it);
      }
      // the leaving rows leave the flow where they stand, the others reflow at once
      for (const it of leaving) {
        it.leaving = true;
        it.row.classList.add('is-leaving');
        Object.assign(it.row.style, { position: 'absolute', left: '0', right: '0', top: `${first.get(it) - bodyTop}px` });
      }
      for (const it of entering) it.row.hidden = false;
      empty.hidden = next.size > 0;

      // the rows that stay wait for the leaving ones to fade a little before they glide
      const glideDelay = leaving.length ? 130 : 0;
      for (const it of staying) {
        const dy = first.get(it) - it.row.getBoundingClientRect().top;
        if (Math.abs(dy) < 0.5) continue;
        it.anims.push(it.row.animate([{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0)' }],
          { duration: 620, delay: glideDelay, easing: EASE_OUT, fill: 'backwards' }));
      }
      for (const it of leaving) {
        const fade = it.row.animate(
          [{ opacity: 1, transform: 'scale(1)', filter: 'blur(0px)' }, { opacity: 0, transform: 'scale(.985)', filter: 'blur(5px)' }],
          { duration: 220, easing: EASE_LEAVE, fill: 'forwards' },
        );
        it.anims.push(fade);
        fade.finished.then(() => { if (it.leaving) endLeave(it); }, () => {});
      }
      const d0 = leaving.length ? 120 : 0;
      entering.forEach((it, i) => {
        it.anims.push(it.row.animate(
          [{ opacity: 0, transform: 'translateY(.7rem)', filter: 'blur(6px)' }, { opacity: 1, transform: 'translateY(0)', filter: 'blur(0px)' }],
          { duration: 480, delay: d0 + Math.min(i, 8) * 40, easing: EASE_OUT, fill: 'backwards' },
        ));
      });
      if (!empty.hidden && !wasEmpty) {
        empty.animate(
          [{ opacity: 0, transform: 'translateY(.6rem) scale(.97)', filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0px)' }],
          { duration: 520, delay: d0 + 40, easing: EASE_OUT, fill: 'backwards' },
        );
      }
    }

    return h('div.pat', head, kpis, table);
  },

  mount(el, ctx) {
    // #/patients?focus=<id>: scroll to the row once it has built in, then pulse it
    const id = ctx.params.focus;
    const row = id && el.querySelector(`.pat-row[data-id="${CSS.escape(id)}"]`);
    if (!row) return;
    ctx.timeout(() => {
      // only scroll when the row is not already in view (under the top bar, or below the fold)
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const r = row.getBoundingClientRect();
      if (r.top < 6 * rem || r.bottom > window.innerHeight - 4 * rem) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row.classList.add('is-focus');
    }, 1050);
  },
};
