// Charts of Vigie (SPEC §6–7). Every factory returns ONE element that:
//   - carries data-play and renders its final layout at once in a ZERO state (lines undrawn, bars at 0,
//     gauges empty…),
//   - exposes el.play({ delay = 0, instant = false } = {}) (draw-in; no-op once played) and el.reset()
//     (back to the zero state, for replays),
//   - is responsive to its container (ResizeObserver or viewBox) and takes its colours from the CSS
//     variables of the theme (with hex fallbacks), so light and dark both work.
// Pointer-driven parts (tooltips, hovered markers, donut segments) listen to pointermove /
// pointerleave on the chart itself (works with the shell's synthetic cursor).
//
//   sparkArea(values, opts)     smooth sparkline + gradient area            .update(values)
//   miniBars(values, opts)      7 rounded bars                               .update(values)
//   barcode(values, opts)       ~26 thin split bars, the right part deep     .update(values)
//   lineChart(cfg)              2 lines + markers + soft area + axis + tip   .update(cfg)
//   areaChart(cfg)              2 smooth series with gradient fills + tip    .update(cfg)
//   radialBars(opts)            ~44 bars on a 270° arc, .center slot          .update(value)
//   donut(segments, opts)       rounded segments with gaps, .center slot     .highlight(i)
//   ringGauge(value, opts)      percentage ring, .center slot                .update(value)
//   hBars(rows, opts)           horizontal bars with odometer values         .update(rows)
//   heatmap(matrix, opts)       cells appearing in a diagonal wave + tip
//   stars(rating, opts)         5 stars, partial last star
//   progress(opts)              shift bar filled up to a « now » marker, or dotted   .setNow(date)
import './charts.css';
import { odometer } from './odometer.js';
import { int, toMinutes } from './fmt.js';

/* ------------------------------------------------------------------------------------------------
 * Helpers
 * ---------------------------------------------------------------------------------------------- */

const NS = 'http://www.w3.org/2000/svg';
let ids = 0;
const uid = (p) => `ch-${p}-${++ids}`;

function h(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (parent) parent.append(e);
  return e;
}

function s(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (parent) parent.append(e);
  return e;
}

export const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
export const EASE_IN_OUT = 'cubic-bezier(.65, 0, .35, 1)';
const EASE_BACK = 'cubic-bezier(.34, 1.45, .64, 1)';
const EASE_DRAW = 'cubic-bezier(.45, .05, .3, 1)';

// Fallbacks of the theme tokens (SPEC §3, light theme): used only if a variable is missing.
const TOKENS = {
  'chart-1': '#2B37D1', 'chart-2': '#5A63EE', 'chart-3': '#9DA4FA', 'chart-4': '#D5D8FF', 'chart-area': '#CFC4FA',
  accent: '#3442E0', 'accent-2': '#6C72F1', 'accent-soft': '#E7E9FF',
  ink: '#0D1230', 'ink-2': '#3A4062', 'ink-3': '#7A80A3', 'ink-4': '#959BBB', line: 'rgba(13,18,48,.08)',
  ok: '#1DB56B', warn: '#F0A020', danger: '#E5484D', rose: '#E2477F', grey: '#A3A8C3', navy: '#161B4E',
  'ok-soft': '#DCF5E8', 'warn-soft': '#FDF0D6', 'danger-soft': '#FCE2E3', 'rose-soft': '#FBE2EC', 'grey-soft': '#ECEDF4',
};

/** color('ok') -> 'var(--ok, #1DB56B)'; color('--chart-1') too; any other CSS colour passes through. */
export function color(c) {
  if (!c) return c;
  if (c in TOKENS) return `var(--${c}, ${TOKENS[c]})`;
  if (c.startsWith('--')) {
    const k = c.slice(2);
    return `var(${c}${k in TOKENS ? ', ' + TOKENS[k] : ''})`;
  }
  return c;
}

/** mix(a, b, t): t = 0 -> a, t = 1 -> b (color-mix in oklab, follows the theme). */
export function mix(a, b, t) {
  const p = Math.round((1 - Math.min(1, Math.max(0, t))) * 1000) / 10;
  return `color-mix(in oklab, ${color(a)} ${p}%, ${color(b)})`;
}

const alpha = (c, a) => `color-mix(in srgb, ${color(c)} ${Math.round(a * 100)}%, transparent)`;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const r2 = (v) => Math.round(v * 100) / 100;

// One ResizeObserver for every chart. A detached chart is unobserved (no leak) and observed again
// the next time it is used (ensure()).
const sizeCallbacks = new WeakMap();
const observed = new WeakSet();
let ro = null;
function watch(node, cb) {
  if (typeof ResizeObserver === 'undefined') return;
  if (!ro) {
    ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const t = e.target;
        if (!t.isConnected) {
          ro.unobserve(t);
          observed.delete(t);
          continue;
        }
        const f = sizeCallbacks.get(t);
        if (f) f();
      }
    });
  }
  sizeCallbacks.set(node, cb);
  if (!observed.has(node)) {
    ro.observe(node);
    observed.add(node);
  }
}

// Calls render(w, h) whenever the element's layout size changes. st.ensure() renders now if needed.
function sizer(root, render) {
  const st = { w: 0, h: 0 };
  const check = () => {
    const w = root.clientWidth;
    const hh = root.clientHeight;
    if (!w || !hh || (w === st.w && hh === st.h)) return;
    st.w = w;
    st.h = hh;
    render(w, hh);
  };
  watch(root, check);
  st.ensure = () => {
    if (root.isConnected) watch(root, check);
    if (!st.w || !st.h) check();
    return st.w > 0 && st.h > 0;
  };
  st.redraw = () => {
    if (st.w && st.h) render(st.w, st.h);
  };
  return st;
}

// The play/reset contract. onPlay({ delay, instant, add }) starts the draw-in (add(animation) lets
// reset() cancel it). The zero state is the CSS class .is-zero; animations use fill: 'backwards'
// so the final state is plain CSS once they end (hover transitions keep working).
function playable(root, onPlay, onReset) {
  root.setAttribute('data-play', '');
  root.classList.add('is-zero');
  let anims = [];
  let played = false;
  const add = (a) => {
    if (a) anims.push(a);
    return a;
  };
  root.play = ({ delay = 0, instant = false } = {}) => {
    if (played) return root;
    played = true;
    root.classList.remove('is-zero');
    if (onPlay) onPlay({ delay, instant, add });
    return root;
  };
  root.reset = () => {
    anims.forEach((a) => a.cancel());
    anims = [];
    played = false;
    root.classList.add('is-zero');
    if (onReset) onReset();
    return root;
  };
  Object.defineProperty(root, 'played', { get: () => played });
  return root;
}

const anim = (node, frames, duration, delay = 0, easing = EASE_OUT) =>
  node.animate(frames, { duration, delay: Math.max(0, delay), easing, fill: 'backwards' });

// Runs fn(t) with t from 0 to 1 (eased) over `duration` ms; returns a cancel function.
function tween(duration, fn, ease = easeInOut) {
  let raf = 0;
  const t0 = performance.now();
  const step = (now) => {
    const t = clamp((now - t0) / duration, 0, 1);
    fn(ease(t));
    if (t < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  fn(0);
  return () => cancelAnimationFrame(raf);
}

// Progress -> time for a CSS cubic-bezier easing (to start a marker when the line's head reaches it).
function bezierTimeAt(p, [x1, y1, x2, y2]) {
  const B = (u, a, b) => 3 * a * u * (1 - u) * (1 - u) + 3 * b * u * u * (1 - u) + u * u * u;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (B(m, y1, y2) < p) lo = m;
    else hi = m;
  }
  return B((lo + hi) / 2, x1, x2);
}
const DRAW_CURVE = [0.45, 0.05, 0.3, 1];

// Monotone cubic interpolation (Fritsch–Carlson): smooth, never overshoots the data.
function smoothPath(p) {
  const n = p.length;
  if (n < 2) return n ? `M${r2(p[0].x)},${r2(p[0].y)}` : '';
  if (n === 2) return `M${r2(p[0].x)},${r2(p[0].y)}L${r2(p[1].x)},${r2(p[1].y)}`;
  const m = [];
  const t = [];
  for (let i = 0; i < n - 1; i++) m[i] = (p[i + 1].y - p[i].y) / (p[i + 1].x - p[i].x || 1);
  t[0] = m[0];
  t[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const q = a * a + b * b;
    if (q > 9) {
      const k = 3 / Math.sqrt(q);
      t[i] = k * a * m[i];
      t[i + 1] = k * b * m[i];
    }
  }
  let d = `M${r2(p[0].x)},${r2(p[0].y)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1].x - p[i].x) / 3;
    d += `C${r2(p[i].x + dx)},${r2(p[i].y + t[i] * dx)} ${r2(p[i + 1].x - dx)},${r2(p[i + 1].y - t[i + 1] * dx)} ${r2(p[i + 1].x)},${r2(p[i + 1].y)}`;
  }
  return d;
}

const linePath = (p) => p.map((q, i) => `${i ? 'L' : 'M'}${r2(q.x)},${r2(q.y)}`).join('');

// Cumulative length fraction of a polyline at each vertex (to time markers along a drawn line).
function vertexFractions(p) {
  const acc = [0];
  for (let i = 1; i < p.length; i++) acc[i] = acc[i - 1] + Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  const total = acc[acc.length - 1] || 1;
  return acc.map((v) => v / total);
}

// Resamples `arr` to `n` values (linear) so two series of different lengths can morph.
function resample(arr, n) {
  if (arr.length === n) return arr.slice();
  if (arr.length === 1) return new Array(n).fill(arr[0]);
  return Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1 || 1)) * (arr.length - 1);
    const k = Math.floor(x);
    return lerp(arr[k], arr[Math.min(arr.length - 1, k + 1)], x - k);
  });
}

// Nice axis ticks (count ≈ n) for [min, max].
function niceTicks(min, max, n = 4) {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / n;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 5, 10].map((k) => k * mag).find((k) => span / k <= n) || 10 * mag; // no 2.5: labels stay short
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v / step) * step);
  return out;
}

// Pointer tracking that also closes when the (real or synthetic) pointer moves anywhere else,
// even if no pointerleave reaches the chart.
const hovering = new Set();
let docListener = false;
function trackPointer(root, onMove, onLeave) {
  const leave = () => {
    if (!hovering.has(root)) return;
    hovering.delete(root);
    onLeave();
  };
  root.addEventListener('pointermove', (e) => {
    hovering.add(root);
    onMove(e);
  });
  root.addEventListener('pointerleave', leave);
  root._chLeave = leave;
  if (!docListener) {
    docListener = true;
    const away = (e) => {
      for (const r of hovering) if (!(e.target instanceof Node) || !r.contains(e.target)) r._chLeave();
    };
    document.addEventListener('pointermove', away, { passive: true });
    document.addEventListener('pointerdown', away, { passive: true });
    window.addEventListener('blur', () => [...hovering].forEach((r) => r._chLeave()));
  }
}

// Local pointer position in layout pixels (correct even while a card is scaled by a transform).
function localPoint(root, e, w, hh) {
  const r = root.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * w) / (r.width || 1), y: ((e.clientY - r.top) * hh) / (r.height || 1) };
}

// Glass tooltip inside a chart. show(x, y, content, w) places it above (x, y), flipped below to
// stay inside; with side = { top, bottom } it sits beside the point instead (right of it, or left
// when there is no room), vertically centred on y within [top, bottom]: the hovered markers and
// the guide stay visible.
function makeTip(root) {
  const tip = h('div', 'ch-tip', root);
  tip.setAttribute('aria-hidden', 'true');
  let visible = false;
  return {
    el: tip,
    show(x, y, content, w, side = null) {
      if (typeof content === 'string') tip.innerHTML = content;
      else tip.replaceChildren(content);
      const tw = tip.offsetWidth;
      const th = tip.offsetHeight;
      const gap = 0.75 * rem();
      let tx;
      let ty;
      if (side) {
        tx = x + gap;
        if (tx + tw > w + 0.4 * rem()) tx = x - gap - tw;
        ty = clamp(y - th / 2, side.top, Math.max(side.top, side.bottom - th));
      } else {
        tx = clamp(x - tw / 2, -0.4 * rem(), w - tw + 0.4 * rem());
        ty = y - th - gap;
        if (ty < -0.5 * rem()) ty = y + gap;
      }
      const pos = `translate(${Math.round(tx)}px, ${Math.round(ty)}px)`;
      if (!visible) {
        tip.style.transition = 'none';
        tip.style.transform = pos + ' scale(.96)';
        tip.getBoundingClientRect();
        tip.style.transition = '';
      }
      tip.style.transform = pos;
      tip.classList.add('is-on');
      visible = true;
    },
    hide() {
      tip.classList.remove('is-on');
      visible = false;
    },
  };
}

const tipRow = (c, label, value) =>
  `<div class="ch-tip-row"><i style="background:${c}"></i><span>${label}</span><b>${value}</b></div>`;

/* ------------------------------------------------------------------------------------------------
 * sparkArea: smooth sparkline with a soft gradient area (stat cards, department footers, table rows)
 * ---------------------------------------------------------------------------------------------- */

/**
 * sparkArea(values, { color, fill, area = true, width = .14 (rem), band = [.1, .72], glow, dot, min, max, className })
 * band: where the line lives, as fractions of the height from the top (the area runs to the bottom).
 * el.update(values, { duration }) morphs to new values.
 */
export function sparkArea(values, opts = {}) {
  const o = { color: 'chart-2', fill: null, area: true, width: 0.14, band: null, glow: false, dot: false, min: null, max: null, className: '', ...opts };
  const stroke = color(o.color);
  const fill = color(o.fill || (o.area === true ? 'chart-area' : o.color));
  const band = o.band || (o.area ? [0.1, 0.7] : [0.14, 0.86]);
  const root = h('div', 'ch ch-spark' + (o.className ? ' ' + o.className : ''));
  const svg = s('svg', { class: 'ch-svg', 'aria-hidden': 'true' }, root);
  if (o.glow) svg.style.filter = `drop-shadow(0 0.3rem 0.35rem ${alpha(o.color, 0.42)})`;
  const gid = uid('spark');
  const grad = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, s('defs', null, svg));
  s('stop', { offset: 0, style: `stop-color:${fill};stop-opacity:.75` }, grad);
  s('stop', { offset: 0.55, style: `stop-color:${fill};stop-opacity:.32` }, grad);
  s('stop', { offset: 1, style: `stop-color:${fill};stop-opacity:0` }, grad);
  const areaP = o.area ? s('path', { class: 'ch-area', fill: `url(#${gid})` }, svg) : null;
  const lineP = s('path', { class: 'ch-line', pathLength: 1 }, svg);
  lineP.style.stroke = stroke;
  const dotC = o.dot ? s('circle', { class: 'ch-spark-dot' }, svg) : null;
  if (dotC) dotC.style.fill = stroke;
  let cur = values.slice();
  let pts = [];
  let stopTween = null;

  function draw(w, hh, v = cur) {
    const r = rem();
    const sw = o.width * r;
    const lo = o.min ?? Math.min(...v);
    const hi = o.max ?? Math.max(...v);
    const span = hi - lo || 1;
    const top = band[0] * hh + sw / 2;
    const bot = band[1] * hh - sw / 2;
    const x0 = sw / 2 + (o.dot ? 0.25 * r : 0);
    const x1 = w - sw / 2 - (o.dot ? 0.3 * r : 0);
    pts = v.map((y, i) => ({ x: x0 + (i * (x1 - x0)) / (v.length - 1 || 1), y: bot - ((y - lo) / span) * (bot - top) }));
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    const d = smoothPath(pts);
    lineP.setAttribute('d', d);
    lineP.style.strokeWidth = sw + 'px';
    if (areaP) areaP.setAttribute('d', `${d}L${r2(pts[pts.length - 1].x)},${hh}L${r2(pts[0].x)},${hh}Z`);
    if (dotC) {
      const q = pts[pts.length - 1];
      dotC.setAttribute('cx', r2(q.x));
      dotC.setAttribute('cy', r2(q.y));
      dotC.setAttribute('r', r2(0.2 * r));
    }
  }
  const size = sizer(root, (w, hh) => draw(w, hh));

  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    size.ensure();
    add(anim(lineP, [{ strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }, { strokeDasharray: '1 1', strokeDashoffset: 0.99, opacity: 1, offset: 0.02 }, { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 }], 1000, delay, EASE_DRAW));
    if (areaP) add(anim(areaP, [{ opacity: 0, transform: `translateY(${r2(size.h * 0.3)}px)` }, { opacity: 1, transform: 'translateY(0)' }], 800, delay + 380, EASE_OUT));
    if (dotC) add(anim(dotC, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], 420, delay + 900, EASE_OUT));
  });

  root.update = (next, { duration = 650, instant = false } = {}) => {
    const from = resample(cur, next.length);
    const to = next.slice();
    if (stopTween) stopTween();
    cur = to;
    if (instant || !root.played || !size.ensure()) return size.redraw(), root;
    stopTween = tween(duration, (t) => draw(size.w, size.h, from.map((v, i) => lerp(v, to[i], t))));
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * miniBars: 7 rounded bars (« Patients actifs »)
 * ---------------------------------------------------------------------------------------------- */

const BAR_FILL = {
  deep: `linear-gradient(180deg, ${color('chart-2')} 0%, ${color('chart-1')} 100%)`,
  light: `linear-gradient(180deg, ${color('chart-4')} 0%, ${color('chart-3')} 100%)`,
  fade: `linear-gradient(180deg, ${color('chart-4')} 0%, ${color('chart-2')} 55%, ${color('chart-1')} 100%)`,
};

/**
 * miniBars(values, { tones = ['light','deep','light','deep','light','deep','fade'], max, className })
 * tones: 'deep' | 'light' | 'fade' or any CSS background per bar. Height comes from the container.
 * el.update(values) re-grows the bars to new heights.
 */
export function miniBars(values, opts = {}) {
  const o = { tones: ['light', 'deep', 'light', 'deep', 'light', 'deep', 'fade'], max: null, className: '', ...opts };
  const root = h('div', 'ch ch-mbars' + (o.className ? ' ' + o.className : ''));
  root.setAttribute('aria-hidden', 'true');
  let cur = values.slice();
  let bars = [];
  const heightOf = (v, arr) => clamp(v / (o.max ?? Math.max(...arr) ?? 1), 0.04, 1);
  function build() {
    root.textContent = '';
    bars = cur.map((v, i) => {
      const col = h('span', 'ch-mb-col', root);
      const bar = h('span', 'ch-mb', col);
      const t = o.tones[i % o.tones.length];
      bar.style.background = BAR_FILL[t] || t;
      bar.style.height = r2(heightOf(v, cur) * 100) + '%';
      return bar;
    });
  }
  build();
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    bars.forEach((b, i) => add(anim(b, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.06)', offset: 0.7 }, { transform: 'scaleY(1)' }], 720, delay + i * 60, EASE_OUT)));
  });
  root.update = (next, { instant = false } = {}) => {
    const before = cur.map((v) => heightOf(v, cur));
    cur = next.slice();
    if (cur.length !== bars.length) build();
    bars.forEach((b, i) => {
      const hNew = heightOf(cur[i], cur);
      b.style.height = r2(hNew * 100) + '%';
      if (!instant && root.played) b.animate([{ transform: `scaleY(${r2((before[i] ?? 0) / hNew)})` }, { transform: 'scaleY(1)' }], { duration: 650, delay: i * 35, easing: EASE_OUT });
    });
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * barcode: thin bars split around a centre line, light on the left, deep on the right third
 * ---------------------------------------------------------------------------------------------- */

/**
 * barcode(values, { accentFrom = .64, className })
 * values: numbers 0..1 (symmetric bars) or [up, down] pairs. el.update(values) morphs the heights.
 */
export function barcode(values, opts = {}) {
  const o = { accentFrom: 0.64, className: '', ...opts };
  const root = h('div', 'ch ch-barcode' + (o.className ? ' ' + o.className : ''));
  root.setAttribute('aria-hidden', 'true');
  const norm = (v) => (Array.isArray(v) ? v : [v, v * 0.82]);
  let cur = values.map(norm);
  let halves = [];
  function build() {
    root.textContent = '';
    const from = Math.floor(cur.length * o.accentFrom);
    halves = cur.map(([u, d], i) => {
      const bar = h('span', 'ch-bc' + (i >= from ? ' is-deep' : ''), root);
      const up = h('i', 'ch-bc-up', bar);
      const dn = h('i', 'ch-bc-dn', bar);
      up.style.setProperty('--v', clamp(u, 0.04, 1));
      dn.style.setProperty('--v', clamp(d, 0.04, 1));
      return [up, dn];
    });
  }
  build();
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    halves.forEach(([up, dn], i) => {
      const k = delay + i * 18;
      add(anim(up, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.12)', offset: 0.65 }, { transform: 'scaleY(1)' }], 560, k, EASE_OUT));
      add(anim(dn, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1.12)', offset: 0.65 }, { transform: 'scaleY(1)' }], 560, k + 30, EASE_OUT));
    });
  });
  root.update = (next, { instant = false } = {}) => {
    const before = cur;
    cur = next.map(norm);
    if (cur.length !== halves.length) build();
    halves.forEach((pair, i) => {
      pair.forEach((el, j) => {
        const v = clamp(cur[i][j], 0.04, 1);
        const was = clamp((before[i] || [v, v])[j], 0.04, 1);
        el.style.setProperty('--v', v);
        if (!instant && root.played) el.animate([{ transform: `scaleY(${r2(was / v)})` }, { transform: 'scaleY(1)' }], { duration: 600, delay: i * 14, easing: EASE_OUT });
      });
    });
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * xyChart: the engine of lineChart and areaChart (axes, lines, areas, markers, tooltip, morphs)
 * ---------------------------------------------------------------------------------------------- */

function xyChart(cfg, kind) {
  const o = {
    labels: [],
    series: [],
    yMin: null,
    yMax: null,
    yTicks: 4, // count, or an explicit array of values
    yFormat: (v) => int(v),
    valueFormat: null, // tooltip values (defaults to yFormat)
    window: null, // show only the last N points (areaChart: 3 / 6 / 12 months)
    pad: { t: 0.7, r: 0.8, b: 1.9, l: 2.3 }, // rem
    tooltip: true,
    tipTitle: null, // (index, label) -> string
    className: '',
    ...cfg,
  };
  o.pad = { t: 0.7, r: 0.8, b: 1.9, l: 2.3, ...cfg.pad };
  const root = h('div', `ch ch-xy ch-${kind}` + (o.className ? ' ' + o.className : ''));
  const svg = s('svg', { class: 'ch-svg', 'aria-hidden': 'true' }, root);
  const defs = s('defs', null, svg);
  const clipId = uid('clip');
  const clipRect = s('rect', null, s('clipPath', { id: clipId }, defs));
  const gGrid = s('g', { class: 'ch-grid' }, svg);
  const gAreas = s('g', { class: 'ch-areas', 'clip-path': `url(#${clipId})` }, svg);
  const guide = s('line', { class: 'ch-guide' }, svg);
  const gLines = s('g', { class: 'ch-lines', 'clip-path': `url(#${clipId})` }, svg);
  const gDots = s('g', { class: 'ch-dots', 'clip-path': `url(#${clipId})` }, svg);
  const yAxis = h('div', 'ch-yl', root);
  const xAxis = h('div', 'ch-xl', root);
  const tip = o.tooltip ? makeTip(root) : null;

  let labels = o.labels.slice();
  let series = [];
  let blurId = null;
  let dom = null; // [first, last] visible index (fractional while morphing)
  let geo = null;
  let hover = -1;
  let stopTween = null;

  function makeSeries(def, k) {
    const sr = {
      name: def.name || '',
      color: color(def.color || ['ink-2', 'chart-2', 'chart-1'][k % 3]),
      fill: color(def.fill || def.color || 'chart-area'),
      line: def.line !== false,
      area: !!def.area,
      dots: def.dots ?? kind === 'line',
      smooth: def.smooth ?? kind === 'area',
      width: def.width ?? 0.13,
      opacity: def.fillOpacity ?? (kind === 'line' ? 0.62 : 0.34),
      soft: def.soft ?? (kind === 'line' && !def.line),
      tooltip: def.tooltip !== false,
      cur: def.values.slice(),
      dotEls: [],
    };
    if (sr.area) {
      const gid = uid('area');
      const grad = s('linearGradient', { id: gid, x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
      s('stop', { offset: 0, style: `stop-color:${sr.fill};stop-opacity:${sr.opacity}` }, grad);
      s('stop', { offset: 0.6, style: `stop-color:${sr.fill};stop-opacity:${r2(sr.opacity * 0.42)}` }, grad);
      s('stop', { offset: 1, style: `stop-color:${sr.fill};stop-opacity:0` }, grad);
      sr.areaEl = s('path', { class: 'ch-area', fill: `url(#${gid})` }, gAreas);
      if (sr.soft) {
        if (!blurId) {
          blurId = uid('blur');
          sr.blur = s('feGaussianBlur', { stdDeviation: 3 }, s('filter', { id: blurId, x: '-10%', y: '-30%', width: '120%', height: '160%' }, defs));
        }
        sr.areaEl.setAttribute('filter', `url(#${blurId})`);
      }
    }
    if (sr.line) {
      sr.lineEl = s('path', { class: 'ch-line', pathLength: 1 }, gLines);
      sr.lineEl.style.stroke = sr.color;
    }
    return sr;
  }
  series = o.series.map(makeSeries);

  function syncDots(sr) {
    if (!sr.dots) return;
    while (sr.dotEls.length < sr.cur.length) {
      const c = s('circle', { class: 'ch-dot' }, gDots);
      c.style.stroke = sr.color;
      sr.dotEls.push(c);
    }
    while (sr.dotEls.length > sr.cur.length) sr.dotEls.pop().remove();
  }
  series.forEach(syncDots);

  const count = () => Math.max(...series.map((sr) => sr.cur.length));
  const fullDom = () => {
    const n = count();
    const w = o.window ? Math.min(o.window, n) : n;
    return [n - w, n - 1];
  };
  dom = fullDom();

  function yScale() {
    if (o.yMin != null && o.yMax != null) {
      const ticks = Array.isArray(o.yTicks) ? o.yTicks : Array.from({ length: o.yTicks }, (_, i) => o.yMin + ((o.yMax - o.yMin) * i) / (o.yTicks - 1));
      return { lo: o.yMin, hi: o.yMax, ticks };
    }
    const [a, b] = [Math.floor(dom[0]), Math.ceil(dom[1])];
    const vis = series.flatMap((sr) => sr.cur.slice(a, b + 1));
    let lo = Math.min(...vis);
    let hi = Math.max(...vis);
    const padV = (hi - lo) * 0.12 || 1;
    lo = o.yMin ?? lo - padV;
    hi = o.yMax ?? hi + padV;
    const ticks = Array.isArray(o.yTicks) ? o.yTicks : niceTicks(lo, hi, o.yTicks);
    return { lo: Math.min(lo, ticks[0]), hi: Math.max(hi, ticks[ticks.length - 1]), ticks };
  }
  let ys = yScale();

  function layoutAxes() {
    if (!geo) return;
    yAxis.textContent = '';
    gGrid.textContent = '';
    for (const v of ys.ticks) {
      const y = yAt(v);
      const lab = h('span', null, yAxis);
      lab.textContent = o.yFormat(v);
      lab.style.top = r2((y / geo.h) * 100) + '%';
      lab.style.right = `calc(100% - ${r2(geo.x0)}px + 0.7rem)`;
      s('line', { x1: r2(geo.x0), x2: r2(geo.x1), y1: r2(y), y2: r2(y) }, gGrid);
    }
    xAxis.textContent = '';
    labels.forEach((t, i) => {
      const lab = h('span', null, xAxis);
      lab.textContent = t;
      lab.dataset.i = i;
    });
    placeXLabels();
  }

  function placeXLabels() {
    const kids = xAxis.children;
    for (let i = 0; i < kids.length; i++) {
      const x = xAt(i);
      const inside = x >= geo.x0 - 2 && x <= geo.x1 + 2;
      kids[i].style.left = r2((x / geo.w) * 100) + '%';
      kids[i].style.opacity = inside ? '' : '0';
    }
  }

  const xAt = (i) => geo.x0 + ((i - dom[0]) / (dom[1] - dom[0] || 1)) * (geo.x1 - geo.x0);
  const yAt = (v) => geo.y1 - ((v - ys.lo) / (ys.hi - ys.lo || 1)) * (geo.y1 - geo.y0);

  function draw() {
    if (!geo) return;
    for (const sr of series) {
      const pts = sr.cur.map((v, i) => ({ x: xAt(i), y: yAt(v) }));
      sr.pts = pts;
      const d = sr.smooth ? smoothPath(pts) : linePath(pts);
      if (sr.lineEl) {
        sr.lineEl.setAttribute('d', d);
        sr.lineEl.style.strokeWidth = r2(sr.width * geo.rem) + 'px';
      }
      if (sr.areaEl) sr.areaEl.setAttribute('d', `${d}L${r2(pts[pts.length - 1].x)},${r2(geo.y1)}L${r2(pts[0].x)},${r2(geo.y1)}Z`);
      sr.dotEls.forEach((c, i) => {
        c.setAttribute('cx', r2(pts[i].x));
        c.setAttribute('cy', r2(pts[i].y));
      });
    }
    placeXLabels();
    if (hover >= 0) setHover(hover, true);
  }

  function render(w, hh) {
    const r = rem();
    const p = o.pad;
    geo = { w, h: hh, rem: r, x0: p.l * r, x1: w - p.r * r, y0: p.t * r, y1: hh - p.b * r };
    svg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    const dotR = 0.3 * r;
    const m = dotR + 0.15 * r;
    clipRect.setAttribute('x', r2(geo.x0 - m));
    clipRect.setAttribute('y', r2(-m));
    clipRect.setAttribute('width', r2(geo.x1 - geo.x0 + 2 * m));
    clipRect.setAttribute('height', r2(geo.y1 + 2 * m));
    for (const sr of series) {
      sr.dotEls.forEach((c) => {
        c.setAttribute('r', r2(dotR));
        c.style.strokeWidth = r2(0.11 * r) + 'px';
      });
      if (sr.blur) sr.blur.setAttribute('stdDeviation', r2(0.22 * r));
    }
    guide.setAttribute('y1', r2(geo.y0 - 0.2 * r));
    guide.setAttribute('y2', r2(geo.y1));
    layoutAxes();
    draw();
  }
  const size = sizer(root, render);

  // --- pointer: vertical guide, grown markers and a glass tooltip
  function setHover(i, keep) {
    if (i === hover && !keep) return;
    hover = i;
    for (const sr of series) sr.dotEls.forEach((c, k) => c.classList.toggle('is-on', k === i));
    if (i < 0 || !geo) {
      root.classList.remove('is-hovering');
      if (tip) tip.hide();
      return;
    }
    const x = xAt(i);
    guide.style.transform = `translateX(${r2(x)}px)`;
    root.classList.add('is-hovering');
    if (!tip) return;
    const fmt = o.valueFormat || o.yFormat;
    const title = o.tipTitle ? o.tipTitle(i, labels[i]) : labels[i] ?? '';
    // the lines first, then the areas (« Prévision » on the dashboard), in series order
    const listed = [...series.filter((sr) => sr.tooltip && sr.line), ...series.filter((sr) => sr.tooltip && !sr.line)];
    const rows = listed.map((sr) => tipRow(sr.line ? sr.color : sr.fill, sr.name, fmt(sr.cur[i], sr)));
    const py = series.filter((sr) => sr.line).map((sr) => sr.pts[i].y);
    const mid = (Math.min(...py) + Math.max(...py)) / 2;
    tip.show(x, mid, `<div class="ch-tip-t">${title}</div>${rows.join('')}`, geo.w, { top: geo.y0 - 0.2 * geo.rem, bottom: geo.y1 });
  }
  trackPointer(
    root,
    (e) => {
      if (!root.played || !size.ensure()) return;
      const p = localPoint(root, e, geo.w, geo.h);
      if (p.x < geo.x0 - geo.rem || p.x > geo.x1 + geo.rem || p.y > geo.y1 + 0.5 * geo.rem) return setHover(-1);
      const [a, b] = [Math.ceil(dom[0] - 0.01), Math.floor(dom[1] + 0.01)];
      let best = a;
      for (let i = a; i <= b; i++) if (Math.abs(xAt(i) - p.x) < Math.abs(xAt(best) - p.x)) best = i;
      setHover(best);
    },
    () => setHover(-1),
  );

  // --- draw-in: grid stays (skeleton), lines draw left to right, markers pop as the line reaches
  // them, the areas rise and fade in behind.
  playable(root, ({ delay, instant, add }) => {
    if (instant || !size.ensure()) return;
    const D = 800;
    let k = 0;
    for (const sr of series) {
      if (sr.areaEl) add(anim(sr.areaEl, [{ opacity: 0, transform: `translateY(${r2(geo.h * 0.22)}px)` }, { opacity: 1, transform: 'translateY(0)' }], 900, delay + 380 + k * 80, EASE_OUT));
      if (!sr.lineEl) continue;
      const d0 = delay + 80 + k * 150;
      add(anim(sr.lineEl, [{ strokeDasharray: '1 1', strokeDashoffset: 1, opacity: 0 }, { strokeDasharray: '1 1', strokeDashoffset: 0.995, opacity: 1, offset: 0.01 }, { strokeDasharray: '1 1', strokeDashoffset: 0, opacity: 1 }], D, d0, EASE_DRAW));
      if (kind === 'area') {
        k++;
        continue; // area charts show their markers on hover only
      }
      const [a, b] = [Math.ceil(dom[0] - 0.01), Math.floor(dom[1] + 0.01)];
      const vis = sr.pts.slice(a, b + 1);
      const fr = vertexFractions(vis);
      sr.dotEls.forEach((c, i) => {
        const f = i < a ? 0 : i > b ? 1 : fr[i - a];
        add(anim(c, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1.35)', offset: 0.55 }, { opacity: 1, transform: 'scale(1)' }], 460, d0 + bezierTimeAt(f, DRAW_CURVE) * D - 40, EASE_OUT));
      });
      k++;
    }
  });

  /**
   * update({ labels?, series?: [values | { values }], window? }, { duration = 650, instant })
   * Same number of points: the points glide to their new values. A new window (areaChart 3/6/12
   * months) slides the visible range. Labels cross-fade.
   */
  root.update = (next = {}, { duration = 650, instant = false } = {}) => {
    if (stopTween) stopTween();
    const fromVals = series.map((sr) => sr.cur.slice());
    const fromDom = dom.slice();
    const fromYs = ys;
    if (next.series) {
      next.series.forEach((v, k) => {
        if (!series[k]) return;
        const vals = Array.isArray(v) ? v : v.values;
        if (vals) series[k].cur = vals.slice();
        if (!Array.isArray(v) && v.name) series[k].name = v.name;
      });
    }
    if ('window' in next) o.window = next.window;
    const labelsChanged = next.labels && next.labels.join('|') !== labels.join('|');
    if (next.labels) labels = next.labels.slice();
    const toVals = series.map((sr) => sr.cur.slice());
    const toDom = fullDom();
    dom = toDom;
    const toYs = yScale();
    series.forEach(syncDots);
    if (!size.ensure()) return root;
    if (instant || !root.played) {
      ys = toYs;
      layoutAxes();
      draw();
      return root;
    }
    const lens = series.map((sr, k) => resample(fromVals[k], toVals[k].length));
    if (labelsChanged || fromYs.ticks.join() !== toYs.ticks.join()) {
      ys = toYs;
      layoutAxes();
      for (const el of [xAxis, yAxis]) el.animate([{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 420, easing: EASE_OUT });
    }
    const ysFrom = { ...fromYs };
    stopTween = tween(duration, (t) => {
      series.forEach((sr, k) => {
        sr.cur = toVals[k].map((v, i) => lerp(lens[k][i], v, t));
      });
      dom = [lerp(fromDom[0], toDom[0], t), lerp(fromDom[1], toDom[1], t)];
      ys = { lo: lerp(ysFrom.lo, toYs.lo, t), hi: lerp(ysFrom.hi, toYs.hi, t), ticks: toYs.ticks };
      draw();
      if (t === 1) {
        series.forEach((sr, k) => (sr.cur = toVals[k]));
        ys = toYs;
        layoutAxes();
        draw();
      }
    });
    return root;
  };
  return root;
}

/**
 * lineChart({ labels, series: [{ name, values, color }...], area: { name, values, color }, yMin = 100,
 *             yMax = 400, yTicks = [100, 200, 300, 400], yFormat, tipTitle, className })
 * Straight lines with white circle markers, a soft blurred lavender area behind (« Prévision »),
 * vertical guide + glass tooltip on pointer. el.update({ labels, series, area }) morphs (600 ms).
 */
export function lineChart(cfg) {
  const { area, series = [], ...rest } = cfg;
  const defs = series.map((sr, k) => ({ color: k === 0 ? 'ink-2' : 'chart-2', ...sr, line: true, dots: sr.dots ?? true }));
  if (area) defs.unshift({ color: 'chart-area', ...area, line: false, area: true, dots: false, smooth: true, soft: area.soft ?? true, tooltip: area.tooltip ?? true });
  const el = xyChart({ yMin: 100, yMax: 400, yTicks: [100, 200, 300, 400], ...rest, series: defs }, 'line');
  const upd = el.update;
  el.update = (next = {}, opts) => {
    const s2 = next.series ? [...(area ? [next.area || {}] : []), ...next.series] : next.area ? [next.area] : undefined;
    return upd({ ...next, series: s2 && s2.map((v) => (Array.isArray(v) ? { values: v } : v)) }, opts);
  };
  return el;
}

/**
 * areaChart({ labels, series: [{ name, values, color }...], window, yFormat, valueFormat, yTicks = 4 })
 * Smooth lines with gradient fills (auto « nice » y axis), glass tooltip, markers on hover only.
 * el.update({ window: 6 }) slides to the last 6 points; el.update({ series }) morphs the values.
 */
export function areaChart(cfg) {
  const series = (cfg.series || []).map((sr, k) => ({ color: k === 0 ? 'chart-1' : 'chart-3', ...sr, line: true, area: sr.area ?? true, dots: sr.dots ?? true, smooth: sr.smooth ?? true }));
  return xyChart({ yTicks: 4, pad: { l: 3.4 }, ...cfg, series, className: ['ch-hover-dots', cfg.className].filter(Boolean).join(' ') }, 'area');
}

/* ------------------------------------------------------------------------------------------------
 * radialBars: ~44 short rounded bars on a 270° arc (« Flux de patients »)
 * ---------------------------------------------------------------------------------------------- */

/**
 * radialBars({ value = .72, bars = 44, arc = 270, from = 'chart-1', to = 'chart-3', track = 'chart-4' })
 * value: 0..1. el.center is the slot for the odometer and its labels. el.update(value) re-lights.
 */
export function radialBars(opts = {}) {
  const o = { value: 0.72, bars: 44, arc: 270, from: 'chart-1', to: 'chart-3', track: 'chart-4', className: '', ...opts };
  const root = h('div', 'ch ch-radial' + (o.className ? ' ' + o.className : ''));
  // geometry in a 200 × 172 box: centre (100, 100), bars from radius 64 to 95
  const svg = s('svg', { class: 'ch-svg', viewBox: '0 0 200 172', 'aria-hidden': 'true' }, root);
  const center = h('div', 'ch-center', root);
  const R0 = 66;
  const R1 = 94;
  const W = 6.4;
  const n = o.bars;
  const fills = [];
  for (let i = 0; i < n; i++) {
    const a = (-o.arc / 2 + (o.arc * i) / (n - 1)) * (Math.PI / 180);
    const sin = Math.sin(a);
    const cos = Math.cos(a);
    const at = (r) => [r2(100 + r * sin), r2(100 - r * cos)];
    const [x1, y1] = at(R0 + W / 2);
    const [x2, y2] = at(R1 - W / 2);
    const tr = s('line', { x1, y1, x2, y2, class: 'ch-rb-track' }, svg);
    tr.style.stroke = color(o.track);
    tr.style.strokeWidth = W;
    const f = s('line', { x1, y1, x2, y2, class: 'ch-rb-fill' }, svg);
    f.style.strokeWidth = W;
    fills.push(f);
  }
  let value = o.value;
  let lit = 0;
  function paint() {
    lit = Math.round(clamp(value, 0, 1) * n);
    fills.forEach((f, i) => {
      f.style.stroke = mix(o.from, o.to, lit > 1 ? (i / (lit - 1)) * 0.9 : 0);
      f.classList.toggle('is-off', i >= lit);
    });
  }
  paint();
  root.center = center;
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    fills.forEach((f, i) => {
      if (i >= lit) return;
      add(anim(f, [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.55 }, { opacity: 1, transform: 'scale(1)' }], 400, delay + 60 + i * 19, EASE_OUT));
    });
  });
  root.update = (v, { instant = false } = {}) => {
    const was = lit;
    value = v;
    paint();
    if (instant || !root.played) return root;
    fills.forEach((f, i) => {
      if (i < Math.min(was, lit)) return;
      const on = i < lit;
      const k = on ? i - was : was - 1 - i;
      f.animate(on ? [{ opacity: 0, transform: 'scale(.55)' }, { opacity: 1, transform: 'scale(1)' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 360, delay: Math.max(0, k) * 22, easing: EASE_OUT, fill: 'backwards' });
    });
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * donut: rounded segments with gaps, clockwise sweep (« Couverture des gardes », réhospitalisation)
 * ---------------------------------------------------------------------------------------------- */

// Annular sector from angle a0 to a1 (radians, clockwise from 12 o'clock) with rounded corners.
function sectorPath(cx, cy, R, r, a0, a1, c) {
  const P = (a, rad) => `${r2(cx + rad * Math.sin(a))},${r2(cy - rad * Math.cos(a))}`;
  const span = a1 - a0;
  c = Math.min(c, (R - r) / 2 - 0.01, ((span * r) / 2) * 0.9);
  if (c <= 0.05) {
    const lg = span > Math.PI ? 1 : 0;
    return `M${P(a0, r)}L${P(a0, R)}A${R},${R} 0 ${lg} 1 ${P(a1, R)}L${P(a1, r)}A${r},${r} 0 ${lg} 0 ${P(a0, r)}Z`;
  }
  const dO = Math.asin(c / (R - c));
  const dI = Math.asin(c / (r + c));
  const lgO = a1 - a0 - 2 * dO > Math.PI ? 1 : 0;
  const lgI = a1 - a0 - 2 * dI > Math.PI ? 1 : 0;
  return (
    `M${P(a0, (r + c) * Math.cos(dI))}` +
    `L${P(a0, (R - c) * Math.cos(dO))}` +
    `A${r2(c)},${r2(c)} 0 0 1 ${P(a0 + dO, R)}` +
    `A${R},${R} 0 ${lgO} 1 ${P(a1 - dO, R)}` +
    `A${r2(c)},${r2(c)} 0 0 1 ${P(a1, (R - c) * Math.cos(dO))}` +
    `L${P(a1, (r + c) * Math.cos(dI))}` +
    `A${r2(c)},${r2(c)} 0 0 1 ${P(a1 - dI, r)}` +
    `A${r},${r} 0 ${lgI} 0 ${P(a0 + dI, r)}` +
    `A${r2(c)},${r2(c)} 0 0 1 ${P(a0, (r + c) * Math.cos(dI))}Z`
  );
}

/**
 * donut(segments, { thickness = .24, gap = 2.6 (deg), corner = .32, onHover(index | -1) })
 * segments: [{ value, color, label }]. el.center is the centre slot. Hovering a segment pops it
 * out and dims the others; el.highlight(i) does the same from code (-1 clears).
 */
export function donut(segments, opts = {}) {
  const o = { thickness: 0.24, gap: 2.6, corner: 0.32, onHover: null, className: '', ...opts };
  const root = h('div', 'ch ch-donut' + (o.className ? ' ' + o.className : ''));
  const svg = s('svg', { class: 'ch-svg', viewBox: '0 0 100 100' }, root);
  svg.setAttribute('aria-hidden', 'true');
  const center = h('div', 'ch-center', root);
  const maskId = uid('sweep');
  const mask = s('mask', { id: maskId, maskUnits: 'userSpaceOnUse', x: -10, y: -10, width: 120, height: 120 }, s('defs', null, svg));
  const R = 47;
  const r = R * (1 - o.thickness);
  const mid = (R + r) / 2;
  const sweep = s('path', { class: 'ch-dn-sweep', d: `M50,${50 - mid}A${mid},${mid} 0 1 1 50,${50 + mid}A${mid},${mid} 0 1 1 50,${50 - mid}`, pathLength: 1 }, mask);
  sweep.style.strokeWidth = R - r + 14;
  const g = s('g', { mask: `url(#${maskId})` }, svg);
  const total = segments.reduce((a, x) => a + x.value, 0) || 1;
  const gap = (o.gap * Math.PI) / 180;
  const free = Math.PI * 2 - gap * segments.length;
  let a = gap / 2;
  const paths = segments.map((sg, i) => {
    const span = (sg.value / total) * free;
    const p = s('path', { class: 'ch-dn-seg', d: sectorPath(50, 50, R, r, a, a + span, (R - r) * o.corner) }, g);
    p.style.fill = color(sg.color || ['chart-1', 'chart-2', 'chart-3', 'chart-4', 'grey'][i % 5]);
    p.dataset.i = i;
    a += span + gap;
    return p;
  });
  root.center = center;
  let on = -1;
  root.highlight = (i) => {
    if (i === on) return root;
    on = i;
    paths.forEach((p, k) => p.classList.toggle('is-on', k === i));
    root.classList.toggle('has-on', i >= 0);
    if (o.onHover) o.onHover(i);
    return root;
  };
  trackPointer(
    root,
    (e) => {
      const seg = e.target instanceof Element ? e.target.closest('.ch-dn-seg') : null;
      root.highlight(seg && root.played ? +seg.dataset.i : -1);
    },
    () => root.highlight(-1),
  );
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    add(anim(sweep, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 950, delay, EASE_IN_OUT));
    add(anim(svg, [{ transform: 'rotate(-35deg) scale(.92)' }, { transform: 'rotate(0) scale(1)' }], 950, delay, EASE_OUT));
  });
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * ringGauge: a percentage ring (department occupancy)
 * ---------------------------------------------------------------------------------------------- */

/**
 * ringGauge(value, { color = 'accent', track = color at 14 % opacity, thickness = .1, glow = true })
 * value: 0..1. el.center is the centre slot (odometer « 88 % » + « occupé »). el.update(value).
 */
export function ringGauge(value, opts = {}) {
  const o = { color: 'accent', track: null, thickness: 0.1, glow: true, className: '', ...opts };
  const root = h('div', 'ch ch-ring' + (o.className ? ' ' + o.className : ''));
  const svg = s('svg', { class: 'ch-svg', viewBox: '0 0 100 100', 'aria-hidden': 'true' }, root);
  const center = h('div', 'ch-center', root);
  const sw = 100 * o.thickness;
  const rr = 50 - sw / 2 - 3;
  const d = `M50,${50 - rr}A${rr},${rr} 0 1 1 50,${50 + rr}A${rr},${rr} 0 1 1 50,${50 - rr}`;
  const track = s('path', { class: 'ch-ring-track', d }, svg);
  track.style.stroke = color(o.track || alpha(o.color, 0.14));
  track.style.strokeWidth = sw;
  const fill = s('path', { class: 'ch-ring-fill', d, pathLength: 1 }, svg);
  fill.style.stroke = color(o.color);
  fill.style.strokeWidth = sw;
  if (o.glow) fill.style.filter = `drop-shadow(0 0 2.2px ${alpha(o.color, 0.55)})`;
  let v = clamp(value, 0, 1);
  const off = (x) => r2(1 - clamp(x, 0, 1) * 0.9999);
  fill.style.setProperty('--off', off(v));
  root.center = center;
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    add(anim(fill, [{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.995, opacity: 1, offset: 0.02 }, { strokeDashoffset: off(v), opacity: 1 }], 1000, delay, EASE_OUT));
  });
  root.update = (next, { instant = false } = {}) => {
    const was = v;
    v = clamp(next, 0, 1);
    fill.style.setProperty('--off', off(v));
    if (!instant && root.played) fill.animate([{ strokeDashoffset: off(was) }, { strokeDashoffset: off(v) }], { duration: 800, easing: EASE_OUT });
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * hBars: horizontal bars with rolling values (« Admissions par service »)
 * ---------------------------------------------------------------------------------------------- */

/**
 * hBars(rows, { max, format = int, colors })
 * rows: [{ label, value, display?, color? }]. Values roll with odometers. el.update(rows) re-grows.
 */
export function hBars(rows, opts = {}) {
  const o = { max: null, format: (v) => int(v), colors: null, className: '', ...opts };
  const root = h('div', 'ch ch-hbars' + (o.className ? ' ' + o.className : ''));
  let items = [];
  const maxOf = (rs) => o.max ?? Math.max(...rs.map((x) => x.value));
  function build(rs) {
    root.textContent = '';
    const m = maxOf(rs) || 1;
    items = rs.map((row, i) => {
      const line = h('div', 'ch-hb', root);
      const lab = h('span', 'ch-hb-label', line);
      lab.textContent = row.label;
      const odo = odometer(row.display ?? o.format(row.value), { className: 'ch-hb-value' });
      odo.removeAttribute('data-play'); // driven by the chart (the reveal engine plays the chart)
      line.append(odo);
      const track = h('span', 'ch-hb-track', line);
      const bar = h('span', 'ch-hb-fill', track);
      const c = row.color || (o.colors && o.colors[i % o.colors.length]);
      if (c) bar.style.background = color(c);
      bar.style.width = r2((row.value / m) * 100) + '%';
      return { bar, odo, row };
    });
  }
  build(rows);
  playable(
    root,
    ({ delay, instant, add }) => {
      items.forEach(({ bar, odo }, i) => {
        odo.play({ delay: delay + i * 70, instant });
        if (!instant) add(anim(bar, [{ clipPath: 'inset(0 100% 0 0 round 999rem)' }, { clipPath: 'inset(0 0 0 0 round 999rem)' }], 1000, delay + i * 70, EASE_OUT));
      });
    },
    () => items.forEach(({ odo }) => odo.reset()),
  );
  root.update = (rs, { instant = false } = {}) => {
    if (rs.length !== items.length) {
      build(rs);
      if (root.played) items.forEach(({ odo }) => odo.play({ instant: true }));
      return root;
    }
    const m = maxOf(rs) || 1;
    items.forEach((it, i) => {
      const wasW = parseFloat(it.bar.style.width) || 0;
      const w = (rs[i].value / m) * 100;
      it.bar.style.width = r2(w) + '%';
      it.odo.set(rs[i].display ?? o.format(rs[i].value), { instant: instant || !root.played });
      if (!instant && root.played && w > 0) it.bar.animate([{ transform: `scaleX(${r2(wasW / w)})` }, { transform: 'scaleX(1)' }], { duration: 700, easing: EASE_OUT });
      it.row = rs[i];
    });
    return root;
  };
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * heatmap: intensity grid, cells appear in a diagonal wave (« Occupation des lits »)
 * ---------------------------------------------------------------------------------------------- */

/**
 * heatmap(matrix, { rows, cols, min, max, from = 'chart-4', to = 'chart-1', format, tip(r, c, v) })
 * matrix[row][col] numbers. rows / cols: labels (cols may be sparse: '' hides one).
 */
export function heatmap(matrix, opts = {}) {
  const o = { rows: [], cols: [], min: null, max: null, from: 'chart-4', to: 'chart-1', format: (v) => int(v), tip: null, className: '', ...opts };
  const root = h('div', 'ch ch-heat' + (o.className ? ' ' + o.className : ''));
  const nC = matrix[0]?.length || 0;
  root.style.setProperty('--cols', nC);
  const flat = matrix.flat();
  const lo = o.min ?? Math.min(...flat);
  const hi = o.max ?? Math.max(...flat);
  const cells = [];
  matrix.forEach((row, ri) => {
    const lab = h('span', 'ch-heat-rl', root);
    lab.textContent = o.rows[ri] ?? '';
    row.forEach((v, ci) => {
      const c = h('span', 'ch-heat-cell', root);
      const t = clamp((v - lo) / (hi - lo || 1), 0, 1);
      c.style.background = mix(o.from, o.to, 0.06 + t * 0.94);
      c.dataset.r = ri;
      c.dataset.c = ci;
      cells.push({ el: c, r: ri, c: ci, v });
    });
  });
  h('span', 'ch-heat-rl', root);
  for (let ci = 0; ci < nC; ci++) {
    const lab = h('span', 'ch-heat-cl', root);
    lab.textContent = o.cols[ci] ?? '';
  }
  const tip = makeTip(root);
  let on = null;
  trackPointer(
    root,
    (e) => {
      const cell = e.target instanceof Element ? e.target.closest('.ch-heat-cell') : null;
      if (cell === on) return;
      if (on) on.classList.remove('is-on');
      on = cell && root.played ? cell : null;
      if (!on) return tip.hide();
      on.classList.add('is-on');
      const r = +on.dataset.r;
      const c = +on.dataset.c;
      const v = matrix[r][c];
      const rb = root.getBoundingClientRect();
      const cb = on.getBoundingClientRect();
      const k = root.clientWidth / (rb.width || 1);
      const text = o.tip ? o.tip(r, c, v) : `<div class="ch-tip-t">${o.rows[r] ?? ''}</div>${tipRow(on.style.background, o.cols[c] ?? '', o.format(v))}`;
      tip.show((cb.left + cb.width / 2 - rb.left) * k, (cb.top - rb.top) * k, text, root.clientWidth);
    },
    () => {
      if (on) on.classList.remove('is-on');
      on = null;
      tip.hide();
    },
  );
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    cells.forEach(({ el, r, c }) => add(anim(el, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.08)', offset: 0.6 }, { opacity: 1, transform: 'scale(1)' }], 460, delay + (r + c) * 32, EASE_OUT)));
  });
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * stars: rating with a partial last star
 * ---------------------------------------------------------------------------------------------- */

const STAR = 'M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z';

/**
 * stars(rating, { max = 5, size = .82 (rem), color = 'warn' })
 * Empty stars stay as a pale skeleton; the gold fills pop in one after another.
 */
export function stars(rating, opts = {}) {
  const o = { max: 5, size: 0.82, color: 'warn', className: '', ...opts };
  const root = h('span', 'ch ch-stars' + (o.className ? ' ' + o.className : ''));
  root.style.setProperty('--size', o.size + 'rem');
  root.setAttribute('role', 'img');
  root.setAttribute('aria-label', `${String(rating).replace('.', ',')} sur ${o.max}`);
  const fills = [];
  for (let i = 0; i < o.max; i++) {
    const st = h('span', 'ch-star', root);
    const bg = s('svg', { viewBox: '0 0 24 24', class: 'ch-star-bg' }, st);
    s('path', { d: STAR }, bg);
    const fg = s('svg', { viewBox: '0 0 24 24', class: 'ch-star-fg' }, st);
    s('path', { d: STAR }, fg);
    fg.style.fill = color(o.color);
    const part = clamp(rating - i, 0, 1);
    // the star path spans x 2.1–21.9 of the 24 viewBox: map the fraction onto the visible shape
    const cut = part >= 1 ? 0 : part <= 0 ? 100 : r2(100 - (2.1 + part * 19.8) / 0.24);
    fg.style.setProperty('--cut', cut + '%');
    if (part > 0) fills.push(fg);
    else fg.remove();
  }
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    fills.forEach((fg, i) => add(anim(fg, [{ opacity: 0, transform: 'scale(.3) rotate(-25deg)' }, { opacity: 1, transform: 'scale(1.22) rotate(4deg)', offset: 0.6 }, { opacity: 1, transform: 'scale(1) rotate(0)' }], 520, delay + i * 75, EASE_OUT)));
  });
  return root;
}

/* ------------------------------------------------------------------------------------------------
 * progress: a shift on the day's timeline, filled up to « now », or a dotted « off » bar
 * ---------------------------------------------------------------------------------------------- */

/**
 * progress({ start: '07:00', end: '15:00', now = new Date(), from = '06:00', to = '22:00' })
 *   the bar is the day from `from` to `to`; the shift span is pale, its elapsed part (start -> now)
 *   deep indigo; a « now » marker stands at the current time.
 * progress({ off: true, now })      empty dotted bar + the « now » marker (« Hors planning aujourd’hui »)
 * progress({ value: .6 })           a plain bar filled to 60 % (no marker unless marker: true)
 * el.setNow(date | 'HH:MM') moves the marker and the fill (call it every minute).
 */
export function progress(opts = {}) {
  const o = { start: null, end: null, now: null, from: '06:00', to: '22:00', off: false, value: null, marker: null, className: '', ...opts };
  const root = h('div', 'ch ch-prog' + (o.off ? ' is-off' : '') + (o.className ? ' ' + o.className : ''));
  root.setAttribute('aria-hidden', 'true');
  const track = h('div', 'ch-prog-track', root);
  const plan = h('span', 'ch-prog-plan', track);
  const fill = h('span', 'ch-prog-fill', track);
  const showMarker = o.marker ?? o.value == null;
  const mark = showMarker ? h('span', 'ch-prog-now', root) : null;
  const A = toMinutes(o.from);
  const B = toMinutes(o.to);
  const pos = (m) => clamp((m - A) / (B - A), 0, 1) * 100;
  let now = o.now;
  function place() {
    const n = toMinutes(now ?? new Date());
    if (o.value != null) {
      plan.style.display = 'none';
      fill.style.left = '0%';
      fill.style.width = r2(clamp(o.value, 0, 1) * 100) + '%';
      if (mark) mark.style.left = r2(clamp(o.value, 0, 1) * 100) + '%';
      return;
    }
    if (mark) mark.style.left = r2(pos(n)) + '%';
    if (o.off || o.start == null) {
      plan.style.display = fill.style.display = 'none';
      return;
    }
    const s0 = toMinutes(o.start);
    const s1 = toMinutes(o.end);
    plan.style.left = fill.style.left = r2(pos(s0)) + '%';
    plan.style.width = r2(pos(s1) - pos(s0)) + '%';
    fill.style.width = r2(Math.max(0, pos(clamp(n, s0, s1)) - pos(s0))) + '%';
    root.classList.toggle('is-before', n < s0);
  }
  place();
  root.setNow = (d) => {
    now = d;
    place();
    return root;
  };
  playable(root, ({ delay, instant, add }) => {
    if (instant) return;
    add(anim(plan, [{ opacity: 0 }, { opacity: 1 }], 500, delay, EASE_OUT));
    add(anim(fill, [{ clipPath: 'inset(0 100% 0 0 round 999rem)' }, { clipPath: 'inset(0 0 0 0 round 999rem)' }], 1000, delay + 80, EASE_OUT));
    if (mark) add(anim(mark, [{ opacity: 0, transform: 'translate(-50%, -0.45rem)' }, { opacity: 1, transform: 'translate(-50%, 0.06rem)', offset: 0.7 }, { opacity: 1, transform: 'translate(-50%, 0)' }], 520, delay + 700, EASE_OUT));
  });
  return root;
}
