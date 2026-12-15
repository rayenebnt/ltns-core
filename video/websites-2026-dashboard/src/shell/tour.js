// The hands-free « visite » (SPEC §5.8–5.9): P starts or stops it, ?auto=1 starts it after the intro.
// A scripted take of about 50 s, made to be filmed: Tableau de bord → Équipe soignante → Services →
// Rapports (the order of the reference video), then a finale: the search palette finds Dr Léa
// Fontaine, the theme turns dark and the visit ends on the dashboard. The synthetic cursor
// (shell/cursor.js) does what a person would do: curved moves, hovers, clicks, a little typing.
//
// Robustness: the shield turns any real click, key, wheel or touch into stop() (P and Échap
// included). stop() at any moment leaves a clean state: every await of the script is checked against
// a run token, and hiding the cursor cancels the move, press or scroll it was doing. A step whose
// target is missing is skipped silently. No console output; the same take every time.
// Each step is announced as a 'tour' event ({ step }, also window 'vigie:tour'), for checks and captures.
import { wait, clamp, rem, emit } from './util.js';

const STOP = Symbol('tour-stop');

export function createTour(v) {
  const AUTO = new URLSearchParams(location.search).get('auto') === '1';
  let running = false;
  let run = 0;     // run token
  let starts = 0;

  function clean() {
    v.cursor.hide(); // also cancels whatever the cursor was doing
    v.shield.off();
  }

  /** Stop at once: cursor hidden, shield off, overlays closed, nothing left to act later. */
  function stop() {
    if (!running) return;
    running = false;
    run++;
    clean();
    v.closeOverlays();
    emit('tour', { step: 'stop' });
  }

  /**
   * Start the visit (a no-op while it runs). opts.intro: replay the intro first (default: yes,
   * except for the first start of a ?auto=1 load, which comes right after the intro).
   */
  function start({ intro } = {}) {
    if (running) return;
    const replay = intro ?? !(AUTO && starts === 0);
    starts++;
    running = true;
    const my = ++run;
    v.shield.on(() => stop());
    // forget where the real mouse was: until the tour cursor moves, nothing is hovered
    document.documentElement.dispatchEvent(new PointerEvent('pointerleave'));
    emit('tour', { step: 'start' });
    script(my, replay).then(
      () => { if (my === run) { running = false; clean(); emit('tour', { step: 'end' }); } },
      () => { if (my === run) { running = false; clean(); v.closeOverlays(); } },
    );
  }

  const toggle = () => (running ? stop() : start({ intro: true }));

  // ------------------------------------------------------------------ the take
  async function script(my, replay) {
    const c = v.cursor;
    const live = () => my === run;
    /** await p, then give up if the tour was stopped (or restarted) meanwhile */
    const $ = async (p) => {
      const r = await p;
      if (!live()) throw STOP;
      return r;
    };
    const pause = (ms) => $(wait(ms));
    const mark = (step) => emit('tour', { step });
    const find = (t) => (typeof t === 'string' ? v.target(t) : t) || null;
    const pointIn = (el, [ax, ay]) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width * ax, y: r.top + r.height * ay };
    };
    // a hand takes longer for a longer way, within 450–900 ms
    const durTo = (p) => clamp(330 + Math.hypot(p.x - c.x, p.y - c.y) * 0.36, 450, 900);

    async function move(t, { at = [0.5, 0.5], dur = null, curve } = {}) {
      if (t && typeof t.x === 'number' && !(t instanceof Element)) {
        await $(c.moveTo(t, { duration: dur ?? durTo(t), curve }));
        return true;
      }
      const el = find(t);
      if (!el) return false;
      await $(c.moveTo(el, { at, duration: dur ?? durTo(pointIn(el, at)), curve }));
      return true;
    }
    async function hover(t, hold, opts) {
      if (!(await move(t, opts))) return false;
      await pause(hold);
      return true;
    }
    async function click(t, opts = {}) {
      if (!(await move(t, opts))) return false;
      await pause(90); // the hand settles before the press
      await $(c.click(null, { after: opts.after ?? 150 }));
      return true;
    }
    /** a steady scrub across an element (chart tooltips run along the points) */
    async function scrub(t, from, to, dur) {
      const el = find(t);
      if (!el) return false;
      if (!(await move(el, { at: from }))) return false;
      const a = pointIn(el, from);
      const b = pointIn(el, to);
      const t0 = performance.now();
      await $(new Promise((resolve) => {
        const f = (now) => {
          if (!live()) return resolve();
          const k = Math.min(1, (now - t0) / dur);
          const u = 0.5 - Math.cos(Math.PI * k) / 2; // gentle in and out, steady in the middle
          c.place(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
          if (k < 1) requestAnimationFrame(f);
          else resolve();
        };
        requestAnimationFrame(f);
      }));
      return true;
    }
    /** wait for the page to be there and built in, then let it be seen */
    async function arrive(id, look = 900) {
      for (let i = 0; i < 80 && v.page !== id; i++) await pause(50);
      await $(Promise.race([v.settled(), wait(5000)]));
      await pause(look);
    }
    /**
     * Click a sidebar entry, then drift off it, up into the margin beside the page title: its tooltip
     * leaves the new page, and the next move starts above the cards instead of sweeping across them.
     * The hand leaves the sidebar to the right first (curve < 0: no other entry lights up on the
     * way) and rests in the gutter, clear of the title (7.6 rem) as it builds in letter by letter.
     */
    async function navTo(id) {
      if (!(await click('nav.' + id, { after: 60 }))) return false;
      const sb = find('sidebar');
      const x = sb ? sb.getBoundingClientRect().right + 0.4 * rem() : c.x + 3 * rem();
      await $(c.moveTo({ x, y: 8.6 * rem() }, { duration: 560, curve: -0.15 }));
      return true;
    }

    // ---- 0. a known state, hidden under the intro: every take starts on the logo
    const home = v.page === 'dashboard' && v.theme.get() === 'light' && v.scroller.scrollTop < 1 && !v.palette.isOpen;
    if (replay || !home) {
      const p = v.intro({ first: true }); // the cut is synchronous: the reset below never shows
      v.closeOverlays();
      v.theme.set('light', { instant: true });
      // a theme circle still running (T pressed just before P) ignores that: again, under the navy screen
      if (v.theme.get() !== 'light') {
        await pause(720);
        v.theme.set('light', { instant: true });
      }
      await $(p);
    } else v.closeOverlays();
    await arrive('dashboard', 900);

    // ---- 1. Tableau de bord
    mark('dashboard');
    await $(c.show({ x: innerWidth * 0.4, y: innerHeight * 0.3 }));
    await pause(200);
    mark('dashboard.stat.patients');
    await hover('dashboard.stat.patients', 700, { at: [0.55, 0.42] });
    mark('dashboard.monitor.rea-07');
    if (await click('dashboard.monitor.tab.rea-07')) await pause(1250);
    mark('dashboard.activity.scrub');
    if (await scrub('dashboard.activity.chart', [0.1, 0.56], [0.95, 0.5], 1750)) await pause(300);

    // ---- 2. Équipe soignante
    mark('nav.equipe');
    if (await navTo('equipe')) {
      await arrive('equipe');
      mark('equipe.chip.cardiologie');
      if (await click('equipe.chip.cardiologie')) {
        await pause(1200);
        mark('equipe.chip.all');
        if (await click('equipe.chip.all')) await pause(1000);
      }
      mark('equipe.card.lambert');
      await hover('equipe.card.lambert', 650, { at: [0.5, 0.42] });
      mark('equipe.legend.disponible');
      await hover('equipe.legend.disponible', 1050, { at: [0.32, 0.5] });
    }

    // ---- 3. Services
    mark('nav.services');
    if (await navTo('services')) {
      await arrive('services');
      mark('services.sort');
      if (await click('services.sort', { curve: 0.06 })) {
        await pause(380); // the menu opens; a person reads it
        mark('services.sort.occupation');
        if (await click('services.sort.occupation', { at: [0.4, 0.5] })) await pause(900); // the cards glide
        else v.closeOverlays();
      }
      // the menu has closed over « Attente moyenne »: settle on it, its row lights up in every card
      mark('services.kpi.wait');
      await hover('services.kpi.wait', 1100, { at: [0.5, 0.55] });
    }

    // ---- 4. Rapports
    mark('nav.rapports');
    if (await navTo('rapports')) {
      await arrive('rapports');
      mark('rapports.range.6');
      if (await click('rapports.range.6')) await pause(1000);
      // from right to left: the hand comes from « 6 mois » (top right) and ends above the heat map,
      // so the way down to its peak crosses nothing (left to right, it swept over the donut)
      mark('rapports.revenue.scrub');
      if (await scrub('rapports.revenue', [0.93, 0.5], [0.12, 0.55], 1550)) await pause(250);
      const peak = find('rapports.heatmap.peak');
      const beds = find('rapports.beds');
      mark('rapports.heatmap.peak');
      if (peak && beds) {
        const r = beds.getBoundingClientRect();
        const by = r.bottom - (v.scroller.getBoundingClientRect().bottom - 1.5 * rem());
        if (by > 0) await $(c.scroll({ by, duration: clamp(420 + by * 0.6, 550, 900) }));
        await hover(peak, 900);
      }
    }

    // ---- 5. Finale: search, Dr Léa Fontaine, dark theme, back to the dashboard
    mark('topbar.search');
    if (await click('topbar.search', { at: [0.3, 0.5] })) {
      await pause(420); // the palette springs open and takes the focus
      mark('palette.type');
      const input = v.palette.input;
      for (const [ch, ms] of [['f', 150], ['o', 120], ['n', 170]]) {
        input.value += ch;
        input.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
        await pause(ms);
      }
      await pause(520);
      // Entrée: the palette closes, then the page opens (as palette.run() does, but cancellable)
      mark('palette.enter');
      v.palette.close();
      await pause(140);
      v.navigate('equipe', { focus: 'fontaine' });
      await arrive('equipe', 900);
    }
    mark('sidebar.theme');
    if (await click('sidebar.theme')) await pause(950);
    mark('nav.dashboard');
    if (await navTo('dashboard')) await arrive('dashboard', 800);
    mark('cursor.out');
    await move({ x: innerWidth * 0.43, y: innerHeight * 0.33 }, { dur: 650 });
    await pause(250);
    c.hide();
    await pause(300);
  }

  return {
    start,
    stop,
    toggle,
    get running() { return running; },
  };
}
