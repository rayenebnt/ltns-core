// Intro / logo reveal (SPEC §5.4, seq_intro.jpg, seq_wipe.jpg). First load and logo click (or I):
//  1. instant cut to a dark navy layer, the white glyph at its exact sidebar position inside a small
//     lavender circle (a hole in the navy layer, showing the light app beneath, where a navy copy
//     of the glyph waits); first load: hold ≈ 600 ms while the logo breathes; logo click: 120 ms;
//  2. the circle grows to cover the screen, accelerating (exponential radius, ≈ 440 ms);
//  3. meanwhile the sidebar grows down from the logo, its icons appearing one after another, the
//     top bar fades in and the page plays its own build-in.
import { h } from '../ui/dom.js';
import { logoGlyph } from './logo.js';
import { wait, rem, emit } from './util.js';

const GROW_MS = 440;
const SIDEBAR_AT = 200;   // after the growth starts
const SIDEBAR_MS = 480;
const TOPBAR_AT = 190;
const PAGE_AT = 210;

export function createIntro({ sidebar, topbar, credit, router, beforeCut }) {
  const root = document.documentElement;
  const glyph = h('div.intro-glyph', logoGlyph({ stroke: 2.1 }));
  const overlay = h('div.intro', { 'data-hover-skip': '', 'aria-hidden': 'true' }, glyph);
  const ghost = h('div.intro-ghost', { 'aria-hidden': 'true' }, logoGlyph({ stroke: 2.1 }));
  let token = 0;
  let anims = [];
  let running = false;
  let resolveRun = null;

  const cancelAnims = () => {
    anims.forEach((a) => a.cancel());
    anims = [];
  };

  function placeGlyphs() {
    const g = sidebar.logo.querySelector('.logo-glyph').getBoundingClientRect();
    for (const e of [glyph, ghost]) {
      e.style.left = g.left + 'px';
      e.style.top = g.top + 'px';
      e.style.width = g.width + 'px';
      e.style.height = g.height + 'px';
    }
    return { x: g.left + g.width / 2, y: g.top + g.height / 2 };
  }

  function setHole(c, r) {
    overlay.style.setProperty('--x', c.x + 'px');
    overlay.style.setProperty('--y', c.y + 'px');
    overlay.style.setProperty('--r', Math.max(0, r) + 'px');
  }

  function finishParts() {
    cancelAnims();
    root.classList.remove('intro-on', 'intro-sidebar', 'intro-topbar', 'intro-credit');
    overlay.remove();
    ghost.remove();
  }

  /**
   * Play the intro; resolves when the screen is fully revealed and the shell is in place.
   * opts.first: the long hold of the first load; opts.page: the page to land on (default dashboard).
   */
  async function play({ first = false, page = 'dashboard', params = {} } = {}) {
    const my = ++token;
    if (resolveRun) resolveRun();
    running = true;
    const done = new Promise((r) => (resolveRun = r));
    const alive = () => my === token;
    cancelAnims();
    beforeCut && beforeCut();
    emit('intro', { phase: 'start' });

    // ---- 1. the cut
    root.classList.add('intro-on', 'intro-sidebar', 'intro-topbar', 'intro-credit');
    router.cut();
    sidebar.setActive(page, { instant: true });
    topbar.setPage(page, { instant: true });
    const c = placeGlyphs();
    const R = rem();
    const r0 = 2.2 * R;
    setHole(c, r0);
    document.body.append(ghost, overlay);
    overlay.classList.remove('is-out');

    // ---- hold (the logo breathes once on the first load)
    const hold = first ? 600 : 120;
    if (first) {
      const breathe = [{ scale: '1' }, { scale: '1.12', offset: 0.45 }, { scale: '1' }];
      const opts = { duration: hold, easing: 'cubic-bezier(.45, 0, .35, 1)' };
      anims.push(glyph.animate(breathe, opts), ghost.animate(breathe, opts));
      const t0 = performance.now();
      await new Promise((res) => {
        const f = (now) => {
          if (!alive()) return res();
          const k = Math.min(1, (now - t0) / hold);
          setHole(c, r0 * (1 + 0.14 * Math.sin(Math.PI * Math.min(1, k / 0.9))));
          if (k < 1) requestAnimationFrame(f);
          else res();
        };
        requestAnimationFrame(f);
      });
    } else await wait(hold);
    if (!alive()) return done;

    // ---- 2. the circle grows (exponential radius: the reference's accelerating wipe)
    const far = Math.hypot(Math.max(c.x, innerWidth - c.x), Math.max(c.y, innerHeight - c.y)) + R;
    const tGrow = performance.now();
    const grow = new Promise((res) => {
      const f = (now) => {
        if (!alive()) return res();
        const k = Math.min(1, (now - tGrow) / GROW_MS);
        setHole(c, r0 * Math.pow(far / r0, k));
        if (k < 1) requestAnimationFrame(f);
        else res();
      };
      requestAnimationFrame(f);
    });

    // ---- 3. the shell builds while the circle grows
    setTimeout(() => {
      if (!alive()) return;
      const sb = sidebar.el;
      const a = sb.animate(
        [{ clipPath: 'inset(0 0 100% 0 round 2.125rem)' }, { clipPath: 'inset(0 0 0% 0 round 2.125rem)' }],
        { duration: SIDEBAR_MS, easing: 'cubic-bezier(.45, 0, .4, 1)', fill: 'both' },
      );
      anims.push(a);
      // the icons appear one after another as the pill passes them
      const H = sb.getBoundingClientRect().height || 1;
      const top = sb.getBoundingClientRect().top;
      const parts = [sidebar.logo, ...sb.querySelectorAll('.sb-nav .sb-item, .sb-bottom .sb-item')];
      parts.forEach((p, i) => {
        const y = p.getBoundingClientRect().top - top;
        const at = Math.max(0, (y / H) * SIDEBAR_MS * 0.8 - 50) + (i ? 40 : 0);
        anims.push(p.animate(
          [{ opacity: 0, translate: '0 -.45rem', filter: 'blur(3px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }],
          { duration: 380, delay: at, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' },
        ));
      });
      const ind = sb.querySelector('.sb-indicator');
      if (ind) anims.push(ind.animate([{ opacity: 0, scale: '.6' }, { opacity: 1, scale: '1' }],
        { duration: 460, delay: 260, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' }));
      root.classList.remove('intro-sidebar');
      a.finished.then(() => { if (alive()) a.cancel(); }, () => {});
    }, SIDEBAR_AT);

    setTimeout(() => {
      if (!alive()) return;
      anims.push(topbar.el.animate(
        [{ opacity: 0, translate: '0 -.5rem', filter: 'blur(6px)' }, { opacity: 1, translate: '0 0', filter: 'blur(0px)' }],
        { duration: 460, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' },
      ));
      root.classList.remove('intro-topbar');
    }, TOPBAR_AT);

    setTimeout(() => {
      if (!alive()) return;
      router.enter(page, params, { intro: true });
    }, PAGE_AT);

    await grow;
    if (!alive()) return done;
    overlay.remove();
    setTimeout(() => {
      if (!alive()) return;
      ghost.remove();
      if (credit) anims.push(credit.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: 'ease-out', fill: 'backwards' }));
      root.classList.remove('intro-on', 'intro-credit');
      running = false;
      emit('intro', { phase: 'end' });
      if (resolveRun) {
        const r = resolveRun;
        resolveRun = null;
        r();
      }
    }, SIDEBAR_AT + SIDEBAR_MS - GROW_MS + 20);
    return done;
  }

  return {
    play,
    get running() { return running; },
    /** Skip the intro entirely (?intro=0). */
    skip: finishParts,
  };
}
