// Theme (SPEC §5.5): data-theme on <html>, switched with a view transition whose new view grows as a
// circle from the button (≈ 650 ms); without view transitions, a 200 ms cross-fade. The choice is
// remembered in localStorage (?theme=dark|light wins for that load, without being stored).
import { emit } from './util.js';

const KEY = 'vigie.theme';
const root = document.documentElement;
let busy = false;
let fallbackFrom = null; // where the circle starts when no origin is given (the sidebar button)

function stored() {
  try { return localStorage.getItem(KEY); } catch { return null; }
}
function store(t) {
  try { localStorage.setItem(KEY, t); } catch { /* private window: not remembered */ }
}

export function getTheme() {
  return root.dataset.theme === 'dark' ? 'dark' : 'light';
}

function apply(t) {
  root.dataset.theme = t;
  emit('theme', { theme: t });
}

export function initTheme(param, defaultOrigin) {
  fallbackFrom = defaultOrigin || null;
  const t = param === 'dark' || param === 'light' ? param : stored() === 'dark' ? 'dark' : 'light';
  apply(t);
}

export function setDefaultOrigin(el) {
  fallbackFrom = el;
}

function originOf(from) {
  const src = from || (typeof fallbackFrom === 'function' ? fallbackFrom() : fallbackFrom);
  if (src && typeof src.x === 'number' && !(src instanceof Element)) return src;
  if (src instanceof Element && src.isConnected) {
    const r = src.getBoundingClientRect();
    if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  return { x: innerWidth / 2, y: innerHeight / 2 };
}

/** Switch to `next` ('light' | 'dark'); opts.from: an element or { x, y } the circle grows from. */
export function setTheme(next, { from = null, instant = false } = {}) {
  next = next === 'dark' ? 'dark' : 'light';
  if (next === getTheme() || busy) return Promise.resolve();
  store(next);
  if (instant) {
    apply(next);
    return Promise.resolve();
  }
  if (!document.startViewTransition) {
    apply(next);
    const app = document.getElementById('app');
    return app ? app.animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }).finished.catch(() => {}) : Promise.resolve();
  }
  const { x, y } = originOf(from);
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  busy = true;
  root.classList.add('is-theming');
  const vt = document.startViewTransition(() => apply(next));
  vt.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.65, 0, .35, 1)', pseudoElement: '::view-transition-new(root)' },
    );
  }).catch(() => {});
  return vt.finished.catch(() => {}).finally(() => {
    busy = false;
    root.classList.remove('is-theming');
  });
}

export function toggleTheme(opts = {}) {
  return setTheme(getTheme() === 'dark' ? 'light' : 'dark', opts);
}

/** The object pages receive as ctx.theme. */
export const themeApi = {
  get: getTheme,
  set: (t, opts) => setTheme(t, opts),
  toggle: (opts) => toggleTheme(opts),
  get value() { return getTheme(); },
};
