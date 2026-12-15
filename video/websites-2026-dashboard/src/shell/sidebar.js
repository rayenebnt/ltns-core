// Sidebar (SPEC §5.1): the logo, the seven pages, then search / theme / log out at the bottom.
// The active item is a white circle that glides with a spring; it is a window (overflow hidden)
// holding a navy copy of every icon, counter-moved, so whatever icon the circle passes over turns
// navy exactly under it. A small dark notch sticks out of the right edge at the same height.
import { Search, Sun, Moon, LogOut } from 'lucide';
import { h, icon } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { NAV } from './nav.js';
import { logoGlyph } from './logo.js';
import { register } from './registry.js';
import { isMac } from './util.js';

const ICON = { size: 1.15, stroke: 1.75 };

export function createSidebar({ onLogo, onSearch, onTheme, onLogout }) {
  const items = new Map();
  const badges = new Map();
  const ghosts = h('div.sb-ghosts');
  const indicator = h('div.sb-indicator', { 'aria-hidden': 'true' }, ghosts);
  const nav = h('nav.sb-nav', { 'aria-label': 'Navigation principale' }, indicator);

  NAV.forEach((n, i) => {
    const a = h('a.sb-item', { href: '#/' + n.id, 'data-hover': '', 'data-id': n.id, 'aria-label': n.label, style: { '--k': i } },
      icon(n.icon, ICON),
      h('span.sb-tip.tooltip', { 'aria-hidden': 'true' }, n.label));
    if (n.badge) {
      const odo = odometer(String(n.badge), { zero: false, className: 'sb-badge-odo' });
      const b = h('span.badge.sb-badge', { 'aria-label': n.badge + ' à confirmer' }, odo);
      a.append(b);
      badges.set(n.id, { el: b, odo, value: n.badge });
    }
    nav.append(a);
    items.set(n.id, a);
    ghosts.append(h('span.sb-ghost', { 'data-id': n.id }, icon(n.icon, ICON)));
    register('nav.' + n.id, a);
  });

  const logo = h('button.sb-logo', { type: 'button', 'data-hover': '', 'aria-label': 'Vigie\u202F: revoir l’intro', onClick: () => onLogo() },
    logoGlyph(), h('span.sb-tip.tooltip', { 'aria-hidden': 'true' }, 'Vigie · revoir l’intro'));
  register('sidebar.logo', logo);

  const themeBtn = h('button.sb-item.sb-theme', { type: 'button', 'data-hover': '', 'aria-label': 'Changer de thème', onClick: (e) => onTheme(e.currentTarget) },
    h('span.sb-theme-icons', icon(Sun, { ...ICON, className: 'sb-sun' }), icon(Moon, { ...ICON, className: 'sb-moon' })),
    h('span.sb-tip.tooltip', { 'aria-hidden': 'true' }, h('span.sb-tip-light', 'Mode sombre'), h('span.sb-tip-dark', 'Mode clair')));
  const searchBtn = h('button.sb-item', { type: 'button', 'data-hover': '', 'aria-label': 'Rechercher', onClick: () => onSearch() },
    icon(Search, ICON), h('span.sb-tip.tooltip', { 'aria-hidden': 'true' }, 'Rechercher · ' + (isMac() ? '⌘K' : 'Ctrl K')));
  const logoutBtn = h('button.sb-item', { type: 'button', 'data-hover': '', 'aria-label': 'Se déconnecter', onClick: () => onLogout() },
    icon(LogOut, ICON), h('span.sb-tip.tooltip', { 'aria-hidden': 'true' }, 'Se déconnecter'));
  register('sidebar.search', searchBtn);
  register('sidebar.theme', themeBtn);
  register('sidebar.logout', logoutBtn);

  const notch = h('div.sb-notch', { 'aria-hidden': 'true' });
  const el = h('aside.sidebar', { 'data-tour': 'sidebar' },
    h('div.sb-body', logo, nav, h('div.sb-bottom', searchBtn, themeBtn, logoutBtn)),
    notch);

  let activeId = null;
  function setActive(id, { instant = false } = {}) {
    const k = NAV.findIndex((n) => n.id === id);
    activeId = k < 0 ? null : id;
    for (const [nid, a] of items) {
      const on = nid === id;
      a.classList.toggle('is-active', on);
      if (on) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    if (instant) el.classList.add('no-glide');
    el.style.setProperty('--active', String(Math.max(0, k)));
    el.classList.toggle('has-active', k >= 0);
    if (instant) {
      void el.offsetWidth;
      el.classList.remove('no-glide');
    }
  }

  /** Badge of a nav item (rendez-vous: 12 -> 11 rolls with the odometer); 0 hides it with a pop. */
  function setBadge(id, n) {
    const b = badges.get(id);
    if (!b) return;
    b.value = n;
    b.el.classList.toggle('is-gone', !(n > 0));
    if (n > 0) b.el.setAttribute('aria-label', n + ' à confirmer');
    else b.el.removeAttribute('aria-label');
    if (n > 0) b.odo.set(String(n), { turns: 0 });
  }

  return {
    el,
    logo,
    nav,
    items,
    themeButton: themeBtn,
    setActive,
    setBadge,
    get active() { return activeId; },
    badge: (id) => (badges.get(id) || {}).value,
  };
}
