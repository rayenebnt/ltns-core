// The application shell: builds the frame (background, sidebar, top bar, page outlet, overlays,
// credit, small-screen notice), wires the router, the intro, the theme, the keyboard, the hover
// engine and the synthetic cursor, and exposes window.__vigie for the tour script.
import './shell.css';
import { h } from '../ui/dom.js';
import { PAGES } from '../pages/index.js';
import { DEFAULT_PAGE } from './nav.js';
import { logoGlyph } from './logo.js';
import { createSidebar } from './sidebar.js';
import { createTopbar } from './topbar.js';
import { createRouter, parseHash } from './router.js';
import { createIntro } from './intro.js';
import { initTheme, themeApi, setDefaultOrigin } from './theme.js';
import { initHover, refreshHover } from './hover.js';
import { initCursor, cursor, shield } from './cursor.js';
import { initPopovers, openMenu, closePopover } from './popover.js';
import { createPalette } from './palette.js';
import { createMenus } from './menus.js';
import { initToast, toast, DEMO_MESSAGE } from './toast.js';
import { initKeys } from './keys.js';
import { register, target, targetNames } from './registry.js';
import { on, emit, wait } from './util.js';
import { now } from './clock.js';

function loadFonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const all = Promise.all([
    document.fonts.load('400 1em Inter'),
    document.fonts.load('600 1em Inter'),
    document.fonts.load('italic 400 1em "Instrument Serif"'),
  ]).catch(() => {});
  return Promise.race([all, wait(1500)]);
}

export async function boot({ tour = null } = {}) {
  const query = new URLSearchParams(location.search);
  const app = document.getElementById('app');

  // ---- frame
  const outlet = h('main.main', { 'data-scroller': '', 'aria-live': 'off' });
  const overlays = h('div.overlays');
  const notice = h('div.small-notice', h('div.small-card', logoGlyph(), h('p', 'Vigie se regarde sur un ordinateur.')));

  let api = null;
  const sidebar = createSidebar({
    onLogo: () => api.intro(),
    onSearch: () => api.openPalette(),
    onTheme: (btn) => themeApi.toggle({ from: btn }),
    onLogout: () => toast('Démonstration\u202F: la déconnexion est désactivée.'),
  });
  let menus = null;
  const topbar = createTopbar({
    onSearch: () => api.openPalette(),
    onBell: (btn) => menus.notifications(btn),
    onProfile: (btn) => menus.profile(btn),
  });
  const credit = topbar.credit; // « Concept fictif · LTNS° », in the top bar after the clock
  app.append(h('div.bg', { 'aria-hidden': 'true' }), outlet, topbar.el, sidebar.el);
  document.body.append(overlays, notice);

  initTheme(query.get('theme'), () => sidebar.themeButton);
  setDefaultOrigin(() => sidebar.themeButton);
  initHover();
  initCursor({ scroller: outlet });
  initPopovers(overlays);
  initToast(overlays);

  // ---- router
  const services = {
    navigate: (id, params) => api.navigate(id, params),
    toast: (text, opts) => toast(text, opts),
    theme: themeApi,
    openPalette: (q) => api.openPalette(q),
    menu: (anchor, items, opts) => openMenu(anchor, items, opts),
    badge: (id, n) => sidebar.setBadge(id, n),
  };
  const router = createRouter({
    pages: PAGES,
    outlet,
    services,
    onNavigate: (id, params, { instant = false } = {}) => {
      sidebar.setActive(id, { instant });
      topbar.setPage(id, { instant });
      closePopover({ instant: true });
    },
  });
  on('page', () => refreshHover());
  on('settled', () => refreshHover());

  let palette = null;
  const intro = createIntro({
    sidebar, topbar, credit, router,
    beforeCut: () => {
      closePopover({ instant: true });
      if (palette) palette.close();
    },
  });

  // ---- the API (ctx services, keyboard, tour)
  api = {
    version: 1,
    /** go to a page: navigate('equipe', { focus: 'fontaine' }) */
    navigate(id, params = {}) {
      router.go(id, params);
    },
    get page() { return router.current; },
    /** resolves when no navigation is pending and the page has finished building in */
    settled: () => router.settled(),
    /** replay the intro (lands on the dashboard); resolves when the screen is revealed */
    intro: (opts = {}) => intro.play({ page: DEFAULT_PAGE, ...opts }),
    theme: themeApi,
    /** the demo's fictional « now » (shell/clock.js) */
    now,
    cursor,
    shield,
    openPalette: (q = '') => palette.open(q),
    get palette() { return palette; },
    /** close the palette and any dropdown; true if something was open */
    closeOverlays() {
      const a = closePopover();
      const b = palette ? palette.close() : false;
      return a || b;
    },
    toast: (text, opts) => toast(text, opts),
    DEMO_MESSAGE,
    menu: (anchor, items, opts) => openMenu(anchor, items, opts),
    badge: (id, n) => sidebar.setBadge(id, n),
    notifications: () => menus.notifications(topbar.bell),
    profileMenu: () => menus.profile(topbar.profile),
    target,
    targets: targetNames,
    register,
    on,
    scroller: outlet,
    tour: null,
    /** the tour script registers itself: { start(), stop(), toggle(), running } */
    registerTour(t) {
      api.tour = t;
      return t;
    },
  };
  palette = createPalette({ layer: overlays, api });
  menus = createMenus({ api, topbar });
  initKeys(api);
  window.__vigie = api;
  if (tour) api.registerTour(typeof tour === 'function' ? tour(api) : tour);

  // ---- first page
  await loadFonts();
  const { id: hashId, params: hashParams } = parseHash();
  const first = hashId || DEFAULT_PAGE;
  let ready;
  if (query.get('intro') === '0') {
    intro.skip();
    router.enter(first, hashParams, { instantNav: true });
    ready = Promise.resolve();
  } else {
    ready = intro.play({ first: true, page: first, params: hashParams });
  }
  router.listen();
  ready.then(() => {
    emit('ready', {});
    if (query.get('auto') === '1') {
      setTimeout(() => {
        if (api.tour && !api.tour.running) api.tour.start();
      }, 1500);
    }
  });
  return api;
}
