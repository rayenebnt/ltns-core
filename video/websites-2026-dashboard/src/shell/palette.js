// Command palette (SPEC §5.6): ⌘K / Ctrl K / « / » / the search buttons. Centred glass panel over a
// blurred dim backdrop; results grouped « Patients », « Soignants », « Pages », « Actions »; typing
// filters (accents and case ignored); ↑ ↓ Entrée Échap. Opens and closes with a scale + blur spring.
import { Search, Moon, Sun, Download, RotateCcw, CornerDownLeft } from 'lucide';
import { h, icon, clear } from '../ui/dom.js';
import { avatar, initials } from '../ui/avatars.js';
import { PATIENTS, PROVIDERS, STATUS } from '../data/hospital.js';
import { NAV } from './nav.js';
import { register } from './registry.js';

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const pick = (o, ...keys) => {
  for (const k of keys) if (o && o[k] != null && o[k] !== '') return o[k];
  return '';
};
const sexOf = (p) => {
  const s = String(pick(p, 'sex', 'sexe', 'gender')).toUpperCase();
  return s.startsWith('F') ? 'F' : s.startsWith('H') || s.startsWith('M') ? 'H' : s;
};

function entries(actions) {
  const out = [];
  for (const p of PATIENTS || []) {
    const name = pick(p, 'name', 'nom');
    const age = pick(p, 'age');
    const dept = pick(p, 'service', 'department', 'dept');
    const room = pick(p, 'room', 'bed', 'chambre');
    out.push({
      group: 'Patients', id: pick(p, 'id') || norm(name).replace(/\s+/g, '-'), title: name,
      sub: [age !== '' ? age + '\u202Fans' : '', sexOf(p), dept, room].filter(Boolean).join(' · '),
      visual: () => initials(name, { size: 2 }),
      run: (api, e) => api.navigate('patients', { focus: e.id }),
    });
  }
  for (const d of PROVIDERS || []) {
    const name = pick(d, 'name', 'nom');
    out.push({
      group: 'Soignants', id: pick(d, 'id'), title: name,
      sub: [pick(d, 'role'), (STATUS && STATUS[d.status] && STATUS[d.status].label) || pick(d, 'department', 'service')].filter(Boolean).join(' · '),
      keys: [pick(d, 'department', 'service'), pick(d, 'location')].join(' '),
      visual: () => avatar(pick(d, 'id'), { size: 2 }),
      run: (api, e) => api.navigate('equipe', { focus: e.id }),
    });
  }
  for (const n of NAV) {
    out.push({
      group: 'Pages', id: n.id, title: n.label, sub: n.hint || '',
      visual: () => h('span.pal-icon', icon(n.icon, { size: 1, stroke: 1.8 })),
      run: (api) => api.navigate(n.id),
    });
  }
  for (const a of actions()) out.push({ group: 'Actions', ...a });
  return out;
}

export function createPalette({ layer, api }) {
  const input = h('input.pal-input', { type: 'text', placeholder: 'Rechercher…', 'aria-label': 'Rechercher', autocomplete: 'off', spellcheck: 'false' });
  const list = h('div.pal-list', { role: 'listbox' });
  const panel = h('div.palette', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Recherche rapide' },
    h('div.pal-field', icon(Search, { size: 1.15, stroke: 1.9 }), input, h('span.kbd', 'Échap')),
    list,
    h('div.pal-foot',
      h('span', h('span.kbd', '↑'), h('span.kbd', '↓'), ' naviguer'),
      h('span', h('span.kbd', 'Entrée'), ' ouvrir'),
      h('span', h('span.kbd', 'Échap'), ' fermer')));
  const scrim = h('div.pal-scrim', { onPointerdown: (e) => { if (e.target === scrim) close(); } }, panel);
  register('palette.input', input);

  let isOpen = false;
  let items = [];
  let active = 0;
  let closeTimer = 0;

  const actions = () => {
    const dark = api.theme.get() === 'dark';
    return [
      { id: 'theme', title: dark ? 'Passer en mode clair' : 'Passer en mode sombre', sub: 'Apparence · touche T',
        keys: 'theme thème apparence clair sombre nuit jour',
        visual: () => h('span.pal-icon', icon(dark ? Sun : Moon, { size: 1, stroke: 1.8 })),
        run: () => api.theme.toggle() },
      // opens Rapports on the report row, which scrolls into view and pulses (#/rapports?focus=…)
      { id: 'report', title: 'Bilan mensuel de novembre', sub: 'Rapports · PDF · 2,4 Mo',
        keys: 'telecharger rapport pdf',
        visual: () => h('span.pal-icon', icon(Download, { size: 1, stroke: 1.8 })),
        run: () => api.navigate('rapports', { focus: 'bilan-novembre' }) },
      { id: 'intro', title: 'Revoir l’intro', sub: 'Touche I',
        visual: () => h('span.pal-icon', icon(RotateCcw, { size: 1, stroke: 1.8 })),
        run: () => api.intro() },
    ];
  };

  function render() {
    const q = norm(input.value).trim();
    const words = q.split(/\s+/).filter(Boolean);
    const all = entries(actions);
    const limit = { Patients: 3, Soignants: 3, Pages: 7, Actions: 3 };
    const groups = new Map();
    for (const e of all) {
      const hay = norm(e.title + ' ' + e.sub + ' ' + e.group + ' ' + (e.keys || ''));
      if (words.length && !words.every((w) => hay.includes(w))) continue;
      if (!groups.has(e.group)) groups.set(e.group, []);
      const g = groups.get(e.group);
      if (words.length || g.length < limit[e.group]) g.push(e);
    }
    clear(list);
    items = [];
    for (const [name, group] of groups) {
      list.append(h('div.pal-group', name));
      for (const e of group) {
        const i = items.length;
        const row = h('div.pal-item', {
          role: 'option', 'data-hover': '', 'data-i': i,
          onPointermove: () => setActive(i, false),
          onClick: () => run(i),
        },
          h('span.pal-visual', e.visual()),
          h('span.pal-text', h('span.pal-title', e.title), e.sub ? h('span.pal-sub', e.sub) : null),
          h('span.pal-enter', icon(CornerDownLeft, { size: 0.9, stroke: 2 })));
        list.append(row);
        items.push({ e, row });
      }
    }
    if (!items.length) {
      list.append(h('div.pal-empty', 'Aucun résultat pour «\u202F' + input.value.trim() + '\u202F»'));
    }
    setActive(0, true);
  }

  function setActive(i, scroll = true) {
    if (!items.length) return;
    active = (i + items.length) % items.length;
    items.forEach((it, k) => it.row.classList.toggle('is-active', k === active));
    if (scroll) items[active].row.scrollIntoView({ block: 'nearest' });
  }

  function run(i) {
    const it = items[i];
    if (!it) return;
    close();
    // let the panel start closing before the page transition or the theme switch begins
    setTimeout(() => it.e.run(api, it.e), 140);
  }

  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(active); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });

  function open(query = '') {
    clearTimeout(closeTimer);
    if (!scrim.isConnected) layer.append(scrim);
    input.value = query;
    render();
    isOpen = true;
    scrim.classList.remove('is-out');
    requestAnimationFrame(() => {
      scrim.classList.add('is-in');
      input.focus({ preventScroll: true });
    });
  }

  function close() {
    if (!isOpen) return false;
    isOpen = false;
    scrim.classList.remove('is-in');
    scrim.classList.add('is-out');
    input.blur();
    closeTimer = setTimeout(() => scrim.remove(), 260);
    return true;
  }

  return {
    open,
    close,
    toggle: () => (isOpen ? close() : open()),
    get isOpen() { return isOpen; },
    input,
    /** for the tour: highlight the n-th result (as ↑ ↓ would) */
    select: (i) => setActive(i),
    run: () => run(active),
  };
}
