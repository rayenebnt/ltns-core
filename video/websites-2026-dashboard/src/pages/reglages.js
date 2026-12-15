// « Réglages » (SPEC §7.7, short version): « Réglages du compte ».
//
//   Profil          the user (avatar with its ring, Dr Inès Morel, role, hospital) and the scope of her
//                   account (services, beds, active patients: odometers); « Modifier » (demo toast)
//   Sécurité        double authentication (activated), last sign-in, « Changer le mot de passe » (toast)
//   Notifications   four toggles (state kept while the demo runs), the count in the sub rolls
//   Apparence       three previews drawn in CSS (Clair, Sombre, Système); a click switches the theme
//                   with the circle reveal growing from the clicked preview
//   À propos        the fictional concept, in plain words
//
// #/reglages?focus=profil (the profile menu of the top bar) rings the Profil card.
// Tour targets: reglages.profile, reglages.edit, reglages.security, reglages.notifications,
// reglages.toggle.<alertes | resume | releves | rapports>, reglages.appearance,
// reglages.theme.<light | dark | system>, reglages.about.
import {
  ArrowLeftRight, BellRing, Building2, Check, CircleCheck, FileChartColumn, History, KeyRound, Palette, Pencil,
  ShieldCheck, Sunrise, Bell, UserRound,
} from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { avatar } from '../ui/avatars.js';
import { NBSP, int } from '../ui/fmt.js';
import { logoGlyph } from '../shell/logo.js';
import { ABOUT, DEPARTMENT_TOTALS, NOTIFICATION_SETTINGS, PATIENT_TOTALS, USER } from '../data/hospital.js';
import './reglages.css'; // after the ui modules, so the page rules come later in the bundle

// what each notification is about, and the agreement of « activé » with its label
const NOTIF_META = {
  alertes: { ic: BellRing, tone: 'danger', text: 'Constantes hors limites, en temps réel', agree: 'es' },
  resume: { ic: Sunrise, tone: 'warn', text: 'Chaque matin à 07:30', agree: '' },
  releves: { ic: ArrowLeftRight, tone: 'accent', text: 'Changements d’équipe et confirmations', agree: 'es' },
  rapports: { ic: FileChartColumn, tone: 'ok', text: 'Dès qu’un rapport est consolidé', agree: 's' },
};

const THEMES = [
  { value: 'light', label: 'Clair', text: 'Lumineux, pour la journée' },
  { value: 'dark', label: 'Sombre', text: 'Reposant, pour les gardes de nuit' },
  { value: 'system', label: 'Système', text: 'Suit le réglage de l’appareil' },
];

// kept while the demo runs (a later visit shows the same choices)
const notif = new Map(NOTIFICATION_SETTINGS.map((n) => [n.id, n.on]));
let mode = null; // 'light' | 'dark' | 'system'; null: the current theme
// « Système » survives a reload: the shell stores only the theme shown (light | dark)
const CHOICE = 'vigie.themeChoice';
const readChoice = () => {
  try { return localStorage.getItem(CHOICE); } catch { return null; }
};
const writeChoice = (v) => {
  try {
    if (v === 'system') localStorage.setItem(CHOICE, v);
    else localStorage.removeItem(CHOICE);
  } catch { /* private window: not remembered */ }
};

const BARS = [36, 58, 44, 74, 52, 88, 66];

/** A tiny dashboard of one theme, drawn with boxes (colours in reglages.css). */
function shot(kind) {
  return h(`span.reg-shot.is-${kind}`, { 'aria-hidden': 'true' },
    h('span.reg-shot-side', h('i.is-logo'), h('i.is-on'), h('i'), h('i'), h('i')),
    h('span.reg-shot-main',
      h('span.reg-shot-top', h('i.is-crumb'), h('i.is-search'), h('i.is-me')),
      h('span.reg-shot-title', h('i'), h('i.is-em')),
      h('span.reg-shot-kpis', h('i'), h('i'), h('i')),
      h('span.reg-shot-chart', BARS.map((v, i) => h('i', { class: { 'is-hi': i === 5 }, style: { '--v': v / 100 } })))));
}

export default {
  id: 'reglages',

  render(ctx) {
    const page = ctx.page;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const system = () => (mq.matches ? 'dark' : 'light');
    if (mode === null && readChoice() === 'system') mode = 'system'; // chosen before a reload
    // the theme may have changed elsewhere (the sidebar button) since the last visit
    if (mode !== (ctx.theme.get()) && !(mode === 'system' && system() === ctx.theme.get())) mode = ctx.theme.get();

    /* ---------------------------------------------------------------- head */
    const saved = h('span.reg-saved', icon(CircleCheck), 'Modifications enregistrées automatiquement');
    const head = pageHead({ title: page.title, em: page.em, sub: page.sub, actions: [saved] });

    /* ---------------------------------------------------------------- Profil */
    const edit = h('button.btn.btn-sm', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(Pencil), 'Modifier');
    ctx.register('reglages.edit', edit);
    const stat = (value, label) => h('div.reg-stat', h('b.reg-stat-value', odometer(value)), h('span.reg-stat-label', label));
    const fact = (label, value) => h('div.reg-fact', h('span', label), h('b', value));
    const profile = h('section.card.reg-profile', { 'data-order': 0 },
      h('div.card-head',
        h('span.icon-dot', icon(UserRound)),
        h('div', h('h2.card-title', 'Profil'), h('p.card-sub', 'Visible par les équipes de l’hôpital')),
        h('div.card-actions', edit)),
      h('div.reg-profile-body', { 'data-cascade': '' },
        h('div.reg-id',
          avatar(USER.avatar, { size: 4.6, status: 'ok', alt: '' }),
          h('div.reg-id-txt',
            h('b.reg-name', `Dr${NBSP}${USER.name}`),
            h('span.reg-role', USER.role),
            h('span.reg-org', icon(Building2), USER.hospital))),
        stat(int(DEPARTMENT_TOTALS.count), 'services'),
        stat(int(DEPARTMENT_TOTALS.beds.total), 'lits'),
        stat(int(PATIENT_TOTALS.active), 'patients actifs')),
      h('div.reg-facts', { 'data-cascade': '' },
        fact('Pôle', 'Direction médicale'),
        fact('Rôle dans Vigie', 'Administratrice'),
        fact('Membre depuis', 'mars 2019'),
        fact('Langue', 'Français')));
    ctx.register('reglages.profile', profile);

    /* ---------------------------------------------------------------- Sécurité */
    const secRow = (ic, tone, label, text, end) => h('div.reg-sec-row',
      h('span.icon-dot.is-sm.reg-ic', { style: { '--tone': `var(--${tone})`, '--tone-soft': `var(--${tone}-soft)` } }, icon(ic)),
      h('span.reg-row-txt', h('b', label), h('small', text)),
      end);
    const pass = h('button.btn.btn-sm.reg-pass', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() },
      icon(KeyRound), 'Changer le mot de passe');
    const security = h('section.card.reg-security', { 'data-order': 1 },
      h('div.card-head',
        h('span.icon-dot', icon(ShieldCheck)),
        h('div', h('h2.card-title', 'Sécurité'), h('p.card-sub', 'Accès au compte'))),
      h('div.reg-sec-list', { 'data-cascade': '' },
        secRow(ShieldCheck, 'ok', 'Double authentification', 'Un code à chaque connexion',
          h('span.status.ok.is-sm', USER.twoFactor ? 'Activée' : 'Désactivée')),
        secRow(History, 'accent', 'Dernière connexion', 'Aujourd’hui à 08:12', h('span.reg-sec-end', 'Ce poste'))),
      pass);
    ctx.register('reglages.security', security);
    ctx.register('reglages.password', pass);

    /* ---------------------------------------------------------------- Notifications */
    const active = () => NOTIFICATION_SETTINGS.filter((n) => notif.get(n.id)).length;
    const countOdo = odometer(String(active()), { zero: false });
    const countWord = h('span');
    const paintCount = (roll) => {
      const n = active();
      if (roll) countOdo.set(String(n), { turns: 0, duration: 520 });
      countWord.textContent = ` active${n > 1 ? 's' : ''} sur ${NOTIFICATION_SETTINGS.length}`;
    };
    paintCount(false);
    const toggles = NOTIFICATION_SETTINGS.map((n) => {
      const meta = NOTIF_META[n.id] || { ic: Bell, tone: 'accent', text: '', agree: '' };
      const input = h('input', {
        type: 'checkbox',
        checked: notif.get(n.id),
        onChange: () => {
          notif.set(n.id, input.checked);
          paintCount(true);
          ctx.toast(`${n.label} ${input.checked ? 'activé' : 'désactivé'}${meta.agree}`, { tone: input.checked ? 'ok' : 'info', duration: 2200 });
        },
      });
      const row = h('label.toggle.reg-toggle', { 'data-hover': '' },
        input,
        h('span.toggle-track'),
        h('span.icon-dot.is-sm.reg-ic', { style: { '--tone': `var(--${meta.tone})`, '--tone-soft': `var(--${meta.tone}-soft)` } }, icon(meta.ic)),
        h('span.reg-row-txt', h('b', n.label), meta.text ? h('small', meta.text) : null));
      ctx.register('reglages.toggle.' + n.id, row);
      return row;
    });
    const notifications = h('section.card.reg-notifs', { 'data-order': 2 },
      h('div.card-head',
        h('span.icon-dot', icon(Bell)),
        h('div', h('h2.card-title', 'Notifications'), h('p.card-sub', countOdo, countWord))),
      h('div.reg-toggles', { 'data-cascade': '' }, toggles));
    ctx.register('reglages.notifications', notifications);

    /* ---------------------------------------------------------------- Apparence */
    const options = THEMES.map((t) => {
      const el = h('button.reg-theme', {
        type: 'button', role: 'radio', 'aria-checked': 'false', 'data-hover': '', 'data-value': t.value,
        onClick: () => choose(t.value, el),
      },
      h('span.reg-frame',
        h('span.reg-mini', { class: 'is-' + t.value }, t.value === 'system' ? [shot('light'), shot('dark')] : shot(t.value))),
      h('span.reg-theme-foot',
        h('span.reg-radio', icon(Check, { stroke: 3.2 })),
        h('span.reg-theme-txt', h('b', t.label), h('small', t.text))));
      ctx.register('reglages.theme.' + t.value, el);
      return el;
    });
    function paintThemes() {
      const cur = mode || ctx.theme.get();
      for (const o of options) {
        const on = o.dataset.value === cur;
        o.classList.toggle('is-checked', on);
        o.setAttribute('aria-checked', String(on));
      }
    }
    function choose(value, el) {
      mode = value;
      writeChoice(value);
      paintThemes();
      Promise.resolve(ctx.theme.set(value === 'system' ? system() : value, { from: el })).then(() => {
        if (ctx.signal.aborted) return;
        // a switch already running ignores the click: show the theme actually there
        if (mode !== 'system' && mode !== ctx.theme.get()) mode = ctx.theme.get();
        paintThemes();
      });
    }
    paintThemes();
    // the sidebar button (or the palette) switches the theme: follow it
    window.addEventListener('vigie:theme', (e) => {
      const t = e.detail && e.detail.theme;
      if (!t) return;
      if (!(mode === 'system' && system() === t)) {
        mode = t;
        writeChoice(t);
      }
      paintThemes();
    }, { signal: ctx.signal });
    // « Système » follows the device while this page is open
    mq.addEventListener('change', () => {
      if (mode === 'system') ctx.theme.set(system(), { from: options[2] });
    }, { signal: ctx.signal });

    const appearance = h('section.card.reg-look', { 'data-order': 3 },
      h('div.card-head',
        h('span.icon-dot', icon(Palette)),
        h('div', h('h2.card-title', 'Apparence'), h('p.card-sub', 'Thème de l’interface, sur cet appareil'))),
      h('div.reg-themes', { role: 'radiogroup', 'aria-label': 'Thème', 'data-cascade': '' }, options));
    ctx.register('reglages.appearance', appearance);

    /* ---------------------------------------------------------------- À propos */
    const about = h('section.card.reg-about', { 'data-order': 4 },
      h('div.card-head',
        h('span.icon-dot.is-tile.is-accent.reg-glyph', logoGlyph()),
        h('div.reg-about-title', h('h2.card-title', 'À propos de Vigie'), h('p.card-sub', 'Démonstration · LTNS° · 2026')),
        h('p.reg-about-text', ABOUT),
        h('div.card-actions', h('span.tag', 'Concept fictif'), h('span.tag.reg-tag-grey', 'Données inventées'))));
    ctx.register('reglages.about', about);

    return h('div.reg', head,
      h('div.reg-grid', profile, security, notifications, appearance, about));
  },

  mount(el, ctx) {
    // #/reglages?focus=profil: ring the Profil card once it has built in
    if (ctx.params.focus !== 'profil') return;
    const card = el.querySelector('.reg-profile');
    if (!card) return;
    ctx.timeout(() => {
      card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      card.classList.add('is-focus-ring');
    }, 650);
  },
};
