// Hash router and page transition (SPEC §5.3). Routes: #/dashboard, #/equipe?focus=fontaine...
// A page module default-exports { id, render(ctx) -> HTMLElement, mount?(el, ctx) -> cleanup }; a
// fresh DOM is built on every visit. Transition: leave (220 ms: opacity, blur, scale .985) -> gap
// (30 ms: the new page mounts as the leave ends; its title and skeletons fade in from opacity 0, so
// there is no empty frame and no visible overlap) -> enter (the reveal choreography). Clicking
// quickly never breaks it: the newest destination wins, a page that is entering simply leaves from
// where it is.
import { NAV_BY_ID, DEFAULT_PAGE } from './nav.js';
import { reveal, revealNode, playAll } from '../ui/reveal.js';
import { register as registerTarget, unregister as unregisterTarget } from './registry.js';
import { onFrame, emit } from './util.js';
import { now } from './clock.js';

export const LEAVE_MS = 220;
export const GAP_MS = 30;
// The reveal of a page that comes in after a leave starts this much « early » (a negative delay):
// mounting a page and painting its first frame take a few frames, during which a fresh animation
// is held at its start; with the lead, those first frames already show the first letters.
export const ENTER_LEAD_MS = 60;

export function parseHash(hash = location.hash) {
  const m = /^#\/?([\w-]*)(?:\?(.*))?$/.exec(hash || '');
  const id = m && NAV_BY_ID[m[1]] ? m[1] : null;
  const params = Object.fromEntries(new URLSearchParams((m && m[2]) || ''));
  return { id, params };
}

export function hashOf(id, params = {}) {
  const q = new URLSearchParams(params).toString();
  return '#/' + id + (q ? '?' + q : '');
}

const sameParams = (a, b) => JSON.stringify(a || {}) === JSON.stringify(b || {});

/**
 * pages: { id: module }; outlet: the scrolling container; services: what ctx exposes from the shell
 * (toast, theme, openPalette, menu, badge...); onNavigate(id): called the instant a navigation starts.
 */
export function createRouter({ pages, outlet, services, onNavigate }) {
  let current = null; // { id, params, el, ctx, cleanup, rv }
  let pendingId = null;
  let seq = 0;
  let leaveEnd = 0;
  let enterTimer = 0;
  let waiters = [];
  let busy = false;

  const settle = () => {
    if (busy) return;
    const w = waiters;
    waiters = [];
    w.forEach((r) => r());
  };

  function makeCtx(id, params, intro) {
    const cleanups = [];
    const ac = new AbortController();
    const ctx = {
      id,
      page: NAV_BY_ID[id],
      params: { ...params },
      intro: !!intro,
      signal: ac.signal,
      navigate: (to, p) => services.navigate(to, p),
      toast: (text, opts) => services.toast(text, opts),
      theme: services.theme,
      /** the demo's fictional « now » (a Date): the day of the data, running from 17:41 */
      now,
      openPalette: (q) => services.openPalette(q),
      menu: (anchor, items, opts) => services.menu(anchor, items, opts),
      badge: (navId, n) => services.badge(navId, n),
      register(name, el) {
        registerTarget(name, el);
        cleanups.push(() => unregisterTarget(name, el));
        return el;
      },
      onCleanup(fn) { cleanups.push(fn); },
      timeout(fn, ms) {
        const t = setTimeout(fn, ms);
        cleanups.push(() => clearTimeout(t));
        return t;
      },
      interval(fn, ms) {
        const t = setInterval(fn, ms);
        cleanups.push(() => clearInterval(t));
        return t;
      },
      /** fn(now, dt) on every frame (one shared loop) until the page leaves; returns a stop function */
      frame(fn) {
        const off = onFrame(fn);
        cleanups.push(off);
        return off;
      },
      /** reveal an element added after the page was built (see ui/reveal.js revealNode) */
      reveal: (el, opts) => revealNode(el, opts),
      playAll: (el, opts) => playAll(el, opts),
      _dispose() {
        ac.abort();
        for (const f of cleanups.splice(0).reverse()) {
          try { f(); } catch (err) { console.error(err); }
        }
      },
    };
    return ctx;
  }

  // pages still playing their leave animation (their finish functions)
  const leaving = new Set();

  function leave(page, { instant = false } = {}) {
    if (!page) return;
    page.rv && page.rv.cancel();
    const { el } = page;
    el.inert = true;
    el.style.pointerEvents = 'none';
    const finish = () => {
      if (!leaving.delete(finish)) return; // already finished
      el.remove();
      try { page.cleanup && page.cleanup(); } catch (err) { console.error(err); }
      page.ctx._dispose();
    };
    leaving.add(finish);
    if (instant) return finish();
    const anim = el.animate(
      [
        { opacity: 1, filter: 'blur(0px)', scale: '1' },
        { opacity: 0, filter: 'blur(10px)', scale: '.985' },
      ],
      { duration: LEAVE_MS, easing: 'cubic-bezier(.4, 0, .9, .6)', fill: 'forwards' },
    );
    leaveEnd = performance.now() + LEAVE_MS;
    anim.finished.then(finish, finish);
  }

  function enter(id, params, { delay = 0, intro = false } = {}) {
    const mod = pages[id];
    const ctx = makeCtx(id, params, intro);
    let el;
    try {
      el = mod.render(ctx);
    } catch (err) {
      console.error(err);
      el = null;
    }
    if (!(el instanceof Element)) el = document.createElement('div');
    el.classList.add('page');
    el.dataset.page = id;
    // With a 30 ms gap, a busy main thread can run this before the leave's finished promise: the
    // old page (already at opacity 0) must go first, or the new one would mount below it and
    // reveal() would see every block as below the fold.
    for (const f of [...leaving]) f();
    outlet.scrollTop = 0;
    outlet.append(el);
    const page = { id, params, el, ctx, cleanup: null, rv: null };
    current = page;
    page.rv = reveal(el, { delay, scroller: outlet });
    try {
      const c = mod.mount && mod.mount(el, ctx);
      if (typeof c === 'function') page.cleanup = c;
    } catch (err) {
      console.error(err);
    }
    emit('page', { id, el, params });
    page.rv.done.then(() => {
      if (current !== page) return;
      busy = false;
      emit('settled', { id });
      settle();
    });
    return page;
  }

  /** Navigate with the full transition (also what a hash change does). */
  function transition(id, params) {
    const token = ++seq;
    busy = true;
    pendingId = id;
    clearTimeout(enterTimer);
    onNavigate && onNavigate(id, params);
    emit('navigate', { id, params });
    if (current) {
      leave(current);
      current = null;
    }
    const now = performance.now();
    const at = Math.max(leaveEnd, now) + GAP_MS;
    enterTimer = setTimeout(() => {
      if (token !== seq) return;
      pendingId = null;
      enter(id, params, { delay: -ENTER_LEAD_MS });
    }, at - now);
  }

  function onHash() {
    const { id, params } = parseHash();
    if (!id) {
      history.replaceState(null, '', hashOf(DEFAULT_PAGE));
      return onHash();
    }
    const here = pendingId || (current && current.id);
    const hereParams = pendingId ? null : current && current.params;
    if (id === here && (pendingId || sameParams(params, hereParams))) return;
    transition(id, params);
  }

  return {
    get current() { return pendingId || (current && current.id) || null; },
    get page() { return current; },
    /** Start listening to the hash. */
    listen() { window.addEventListener('hashchange', onHash); },
    /** Go to a page (with params, e.g. { focus: 'fontaine' }). */
    go(id, params = {}) {
      if (!NAV_BY_ID[id]) return;
      const hash = hashOf(id, params);
      if (location.hash === hash) {
        // same URL: nothing to do unless the page is not there (e.g. after an intro cut)
        if (!current && !pendingId) transition(id, params);
        return;
      }
      location.hash = hash;
    },
    /** Remove the current page at once (the intro covers the screen) and cancel any pending enter. */
    cut() {
      seq++;
      clearTimeout(enterTimer);
      pendingId = null;
      if (current) leave(current, { instant: true });
      current = null;
      busy = true;
    },
    /** Mount a page now (no leave, no gap); the URL is updated silently. */
    enter(id, params = {}, opts = {}) {
      seq++;
      clearTimeout(enterTimer);
      pendingId = null;
      if (current) leave(current, { instant: true });
      history.replaceState(null, '', hashOf(id, params));
      onNavigate && onNavigate(id, params, { instant: !!opts.instantNav });
      return enter(id, params, opts);
    },
    /** Resolves when no navigation is pending and the current page has finished building in. */
    settled() {
      if (!busy) return Promise.resolve();
      return new Promise((r) => waiters.push(r));
    },
  };
}
