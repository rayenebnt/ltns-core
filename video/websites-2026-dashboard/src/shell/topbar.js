// Top bar (SPEC §5.2): breadcrumb « Vigie › page » (the page name swaps with a quick blur cross-fade
// while the pill morphs to its new width), live French date and time, search field (opens the
// palette), bell with its badge, profile. The date and the clock are the demo's fictional « now »
// (shell/clock.js: the day of the data, running from 17:41).
import { Search, Bell, ChevronDown, ChevronRight } from 'lucide';
import { h, icon } from '../ui/dom.js';
import { avatar } from '../ui/avatars.js';
import { dayDate, time } from '../ui/fmt.js';
import { USER } from '../data/hospital.js';
import { now as vigieNow } from './clock.js';
import { NAV_BY_ID } from './nav.js';
import { register } from './registry.js';
import { isMac } from './util.js';

export function createTopbar({ onSearch, onBell, onProfile }) {
  // ---- breadcrumb
  const crumbBg = h('span.crumb-bg');
  const crumbText = h('span.crumb-text', '');
  const crumbPage = h('span.crumb-page', crumbText);
  const crumb = h('div.crumb', { 'data-tour': 'topbar.crumb' },
    h('span.crumb-bgwrap', { 'aria-hidden': 'true' }, crumbBg),
    h('span.crumb-brand', 'Vi', h('span', 'gie')),
    icon(ChevronRight, { size: 0.85, stroke: 2, className: 'crumb-sep' }),
    crumbPage);

  // ---- clock
  const date = h('span.tb-date');
  const clockTime = h('span.tb-time.num');
  // the « concept » mention rides with the clock (it glides with it when the breadcrumb changes width)
  const credit = h('span.credit', 'Concept fictif · LTNS°');
  const clock = h('div.tb-clock', h('span.dot.ok'), date, clockTime, credit);
  let lastMinute = -1;
  const tickClock = () => {
    const now = vigieNow();
    const m = now.getHours() * 60 + now.getMinutes();
    if (m === lastMinute) return;
    lastMinute = m;
    date.textContent = dayDate(now);
    clockTime.textContent = time(now);
  };
  tickClock();
  setInterval(tickClock, 1000);

  // ---- right side
  const search = h('button.tb-search', { type: 'button', 'data-hover': '', 'aria-label': 'Rechercher', onClick: () => onSearch() },
    icon(Search, { size: 1.05, stroke: 1.9 }),
    h('span.tb-search-text', 'Rechercher un patient, un soignant…'),
    h('span.kbd', isMac() ? '⌘K' : 'Ctrl K'));
  const bellBadge = h('span.badge.tb-bell-badge', '3');
  const bell = h('button.tb-bell', { type: 'button', 'data-hover': '', 'aria-label': 'Notifications', onClick: (e) => onBell(e.currentTarget) },
    icon(Bell, { size: 1.1, stroke: 1.8 }), bellBadge);
  const profile = h('button.tb-profile', { type: 'button', 'data-hover': '', 'aria-haspopup': 'menu', onClick: (e) => onProfile(e.currentTarget) },
    h('span.tb-avatar', avatar(USER.avatar || USER.id, { size: 2.2 })),
    h('span.tb-who', h('span.tb-name', USER.name), h('span.tb-role', USER.role)),
    icon(ChevronDown, { size: 0.95, stroke: 2, className: 'tb-chev' }));
  register('topbar.search', search);
  register('topbar.bell', bell);
  register('topbar.profile', profile);

  const el = h('header.topbar',
    h('div.tb-left', crumb, clock),
    h('div.tb-right', search, bell, profile));

  // ---- breadcrumb swap
  let label = '';
  let morphTimer = 0;
  function setPage(id, { instant = false } = {}) {
    const next = (NAV_BY_ID[id] || {}).label || '';
    if (next === label) return;
    label = next;
    if (instant || !crumb.isConnected || !crumbText.textContent) {
      crumbText.textContent = next;
      return;
    }
    const wOld = crumb.offsetWidth;
    const xOld = clock.getBoundingClientRect().left;
    // the old name leaves on top of the new one (out of the flow)
    const old = crumbText.cloneNode(true);
    old.classList.add('is-leaving');
    old.style.left = crumbText.offsetLeft + 'px';
    crumbPage.append(old);
    crumbText.textContent = next;
    const wNew = crumb.offsetWidth;
    const xNew = clock.getBoundingClientRect().left;
    const wMax = Math.max(wOld, wNew);
    // the glass pill morphs from the old width to the new one (clip-path only)
    clearTimeout(morphTimer);
    crumbBg.classList.add('no-anim');
    crumbBg.style.right = wNew - wMax + 'px';
    crumbBg.style.clipPath = `inset(0 ${wMax - wOld}px 0 0 round 999px)`;
    clock.classList.add('no-anim');
    clock.style.transform = `translateX(${xOld - xNew}px)`;
    void crumb.offsetWidth;
    crumbBg.classList.remove('no-anim');
    clock.classList.remove('no-anim');
    crumbBg.style.clipPath = `inset(0 ${wMax - wNew}px 0 0 round 999px)`;
    clock.style.transform = '';
    crumbText.classList.remove('is-entering');
    void crumbText.offsetWidth;
    crumbText.classList.add('is-entering');
    old.addEventListener('animationend', () => old.remove(), { once: true });
    morphTimer = setTimeout(() => {
      crumbBg.classList.add('no-anim');
      crumbBg.style.right = '';
      crumbBg.style.clipPath = '';
      void crumbBg.offsetWidth;
      crumbBg.classList.remove('no-anim');
      crumbText.classList.remove('is-entering');
    }, 520);
  }

  let unread = 3;
  return {
    el,
    setPage,
    /** Bell badge: 0 makes it leave with a pop. */
    setUnread(n) {
      unread = n;
      bellBadge.classList.toggle('is-gone', !(n > 0));
      if (n > 0) bellBadge.textContent = String(n);
    },
    get unread() { return unread; },
    search,
    bell,
    profile,
    credit,
  };
}
