// Synthetic cursor for the automatic tour (SPEC §5.9): a macOS arrow drawn in the DOM that moves on
// smooth curved paths and dispatches real PointerEvents / MouseEvents to whatever is under it, so
// the hover engine, tooltips and pointer-driven charts react exactly as with the mouse.
//
//   await cursor.show()                         fades in (at its last position)
//   await cursor.moveTo(target, { duration })   target: element | 'registry.name' | CSS selector | { x, y }
//   await cursor.click(target?)                 (moves first if a target is given) press + ripple + click
//   await cursor.hover(target, { hold })        moveTo then rest
//   await cursor.scroll({ by | to, duration })  eased scroll of the page (or { el })
//   await cursor.type('texte', { into })        types into the focused field (input events)
//   cursor.key('ArrowDown')                     a keydown + keyup on the focused element
//   cursor.hide()                               (also cancels a move, press, scroll or typing in flight)
//
// The shield (shield.on(onInterrupt) / shield.off()) covers the page during the tour: it hides the
// system cursor and turns any real click, key, wheel or touch into onInterrupt(kind) (and nothing else).
import { h, svg } from '../ui/dom.js';
import { elementAt, setSyntheticHover, refreshHover } from './hover.js';
import { target as findTarget } from './registry.js';
import { wait, clamp, minJerk, rem } from './util.js';

let el = null;
let shieldEl = null;
let pos = { x: 0, y: 0 };
let visible = false;
let over = null;
let pressed = false;
let moveToken = 0;
let gen = 0; // bumped by cancel(): a press, scroll or typing in flight stops where it is
let scroller = null;

function draw() {
  el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
}

export function initCursor({ scroller: sc } = {}) {
  scroller = sc || null;
  pos = { x: innerWidth * 0.62, y: innerHeight * 0.58 };
  el = h('div.vcursor', { 'data-hover-skip': '', 'aria-hidden': 'true' },
    h('div.vcursor-arrow',
      svg('svg', { viewBox: '0 0 20 28', class: 'vcursor-svg' },
        svg('path', { d: 'M2.2 1.9v21.3l5.1-4.8 3.3 7.6 3.6-1.5-3.3-7.5h7z', class: 'vcursor-path', 'stroke-width': 1.7, 'stroke-linejoin': 'round' }))));
  shieldEl = h('div.vshield', { 'data-hover-skip': '', 'aria-hidden': 'true' });
  document.body.append(shieldEl, el);
  draw();
}

// ------------------------------------------------------------------ events
function fire(target, type, extra = {}) {
  if (!target) return true;
  const bubbles = !/enter$|leave$/.test(type);
  const init = {
    bubbles, cancelable: bubbles, composed: true, view: window,
    clientX: pos.x, clientY: pos.y, screenX: pos.x + (window.screenX || 0), screenY: pos.y + (window.screenY || 0),
    button: 0, buttons: pressed ? 1 : 0, ...extra,
  };
  const ev = type.startsWith('pointer')
    ? new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: pressed ? 0.5 : 0, ...init })
    : new MouseEvent(type, init);
  return target.dispatchEvent(ev);
}

const chainOf = (node) => {
  const out = [];
  for (let n = node; n; n = n.parentElement) out.push(n);
  return out;
};

// the boundary events a real pointer produces when it goes from `a` to `b`
function boundary(a, b) {
  if (a === b) return;
  if (a && a.isConnected) {
    fire(a, 'pointerout', { relatedTarget: b });
    fire(a, 'mouseout', { relatedTarget: b });
    for (const n of chainOf(a)) {
      if (b && n.contains(b)) break;
      fire(n, 'pointerleave', { relatedTarget: b });
      fire(n, 'mouseleave', { relatedTarget: b });
    }
  }
  if (b) {
    fire(b, 'pointerover', { relatedTarget: a });
    fire(b, 'mouseover', { relatedTarget: a });
    const enter = [];
    for (const n of chainOf(b)) {
      if (a && a.isConnected && n.contains(a)) break;
      enter.push(n);
    }
    for (const n of enter.reverse()) {
      fire(n, 'pointerenter', { relatedTarget: a });
      fire(n, 'mouseenter', { relatedTarget: a });
    }
  }
}

function under() {
  return elementAt(pos.x, pos.y) || document.documentElement;
}

function dispatchMove() {
  const t = under();
  if (t !== over) boundary(over, t);
  over = t;
  fire(t, 'pointermove');
  fire(t, 'mousemove');
}

// ------------------------------------------------------------------ targets
function resolveElement(t) {
  if (t instanceof Element) return t;
  if (typeof t === 'string') {
    const r = findTarget(t);
    if (r) return r;
    try { return document.querySelector(t); } catch { return null; }
  }
  return null;
}

function scrollParent(node) {
  for (let n = node.parentElement; n; n = n.parentElement) {
    const s = getComputedStyle(n);
    if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 1) return n;
  }
  return null;
}

async function ensureVisible(target) {
  const sp = scrollParent(target);
  if (!sp) return;
  const r = target.getBoundingClientRect();
  const v = sp.getBoundingClientRect();
  const m = 2 * rem();
  if (r.top >= v.top + m && r.bottom <= v.bottom - m) return;
  const delta = r.top + r.height / 2 - (v.top + v.height * 0.45);
  await scroll({ by: delta, el: sp });
}

async function pointOf(t, opts = {}) {
  if (t && typeof t === 'object' && !(t instanceof Element) && typeof t.x === 'number') return { x: t.x, y: t.y };
  const e = resolveElement(t);
  if (!e) throw new Error(`cursor: no target "${t}"`);
  await ensureVisible(e);
  const r = e.getBoundingClientRect();
  const [ax, ay] = opts.at || [0.5, 0.5];
  return { x: r.left + r.width * ax + (opts.dx || 0), y: r.top + r.height * ay + (opts.dy || 0) };
}

// ------------------------------------------------------------------ motion
function tween(duration, step) {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const frame = (now) => {
      const k = clamp((now - t0) / duration, 0, 1);
      step(k);
      if (k < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });
}

/** Glide to a target on a gently curved path (minimum-jerk speed profile, like a hand). */
export async function moveTo(t, opts = {}) {
  const token = ++moveToken;
  const p = await pointOf(t, opts);
  if (token !== moveToken) return;
  const from = { ...pos };
  const dx = p.x - from.x;
  const dy = p.y - from.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.5) {
    dispatchMove();
    return;
  }
  const duration = opts.duration ?? clamp(360 + d * 0.38, 420, 1100);
  // control point: off the straight line by a fraction of the distance, bowing upwards
  const bow = (opts.curve ?? 0.14) * d * (dx >= 0 ? -1 : 1);
  const nx = -dy / d;
  const ny = dx / d;
  const c = { x: from.x + dx / 2 + nx * bow, y: from.y + dy / 2 + ny * bow };
  await tween(duration, (k) => {
    if (token !== moveToken) return;
    const u = minJerk(k);
    const a = 1 - u;
    pos.x = a * a * from.x + 2 * a * u * c.x + u * u * p.x;
    pos.y = a * a * from.y + 2 * a * u * c.y + u * u * p.y;
    draw();
    dispatchMove();
  });
}

function ripple() {
  const r = h('div.vcursor-ripple', { 'data-hover-skip': '', 'aria-hidden': 'true' });
  r.style.left = pos.x + 'px';
  r.style.top = pos.y + 'px';
  document.body.append(r);
  r.addEventListener('animationend', () => r.remove(), { once: true });
}

const focusable = 'input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=""], [contenteditable="true"]';

/** Press, ripple and click on what is under the cursor (after moving to `t` when given). */
export async function click(t, opts = {}) {
  const g = gen;
  if (t != null) await moveTo(t, opts);
  if (g !== gen) return;
  const target = under();
  pressed = true;
  el.classList.add('is-press');
  ripple();
  fire(target, 'pointerdown', { buttons: 1 });
  fire(target, 'mousedown', { buttons: 1 });
  const field = target.closest && target.closest(focusable);
  if (field) field.focus({ preventScroll: true });
  await wait(opts.hold ?? 110);
  if (g !== gen) return; // cancelled while pressed: no release, no click
  pressed = false;
  const upTarget = under();
  fire(upTarget, 'pointerup', { buttons: 0 });
  fire(upTarget, 'mouseup', { buttons: 0 });
  el.classList.remove('is-press');
  if (upTarget === target || target.contains(upTarget) || upTarget.contains(target)) {
    target.dispatchEvent(new MouseEvent('click', {
      bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
      clientX: pos.x, clientY: pos.y, button: 0, buttons: 0,
    }));
  }
  await wait(opts.after ?? 140);
}

/** moveTo then rest a moment (tooltips, chart tips). */
export async function hover(t, opts = {}) {
  await moveTo(t, opts);
  await wait(opts.hold ?? 600);
}

/** Smooth scroll of the page scroller (or opts.el): { by } or { to }, eased, ~600 ms. */
export async function scroll({ by = null, to = null, el: sc = null, duration = null } = {}) {
  const box = sc || scroller;
  if (!box) return;
  const from = box.scrollTop;
  const max = box.scrollHeight - box.clientHeight;
  const dest = clamp(to != null ? to : from + (by || 0), 0, max);
  const d = Math.abs(dest - from);
  if (d < 1) return;
  const g = gen;
  await tween(duration ?? clamp(380 + d * 0.5, 450, 1200), (k) => {
    if (g === gen) box.scrollTop = from + (dest - from) * minJerk(k);
  });
  if (g !== gen) return;
  if (visible) dispatchMove();
  refreshHover();
}

/** Types text into opts.into (an element / name) or the focused field, firing input events. */
export async function type(text, { into = null, delay = 55 } = {}) {
  let field = into ? resolveElement(into) : document.activeElement;
  if (field && !field.matches('input, textarea')) field = field.querySelector('input, textarea');
  if (!field) throw new Error('cursor.type: no field');
  if (document.activeElement !== field) field.focus({ preventScroll: true });
  const g = gen;
  for (const ch of text) {
    if (g !== gen) return;
    const v = field.value + ch;
    field.value = v;
    field.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
    await wait(delay * (0.7 + Math.random() * 0.6));
  }
}

/** A keydown + keyup (untrusted, so the shield lets it through) on the focused element. */
export function key(k, opts = {}) {
  const t = document.activeElement || document.body;
  const init = { key: k, bubbles: true, cancelable: true, composed: true, ...opts };
  t.dispatchEvent(new KeyboardEvent('keydown', init));
  t.dispatchEvent(new KeyboardEvent('keyup', init));
}

export async function show({ x = null, y = null } = {}) {
  if (x != null && y != null) {
    pos = { x, y };
    draw();
  }
  setSyntheticHover(true);
  visible = true;
  el.classList.add('is-on');
  dispatchMove();
  await wait(220);
}

/** Stop whatever the cursor is doing (a move, a press, a scroll, typing): nothing in flight acts later. */
export function cancel() {
  gen++;
  moveToken++;
  pressed = false;
  if (el) el.classList.remove('is-press');
}

export function hide() {
  cancel();
  visible = false;
  el.classList.remove('is-on');
  if (!shieldEl.classList.contains('is-on')) setSyntheticHover(false);
  if (over) boundary(over, null);
  over = null;
}

/** Place the cursor without animating it. */
export function place(x, y) {
  pos = { x, y };
  draw();
  if (visible) dispatchMove();
}

export const cursor = {
  show, hide, cancel, moveTo, click, hover, scroll, type, key, place, wait,
  get x() { return pos.x; },
  get y() { return pos.y; },
  get visible() { return visible; },
  get element() { return el; },
};

// ------------------------------------------------------------------ shield
let shieldHandler = null;
export const shield = {
  /** Cover the page: real input stops the tour (onInterrupt(kind)) and does nothing else. */
  on(onInterrupt) {
    shield.off();
    shieldEl.classList.add('is-on');
    document.documentElement.classList.add('is-touring');
    setSyntheticHover(true);
    const stop = (e) => {
      if (!e.isTrusted) return;
      if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'CapsLock'].includes(e.key)) return;
      e.stopImmediatePropagation();
      // browser shortcuts (reload, full screen...) keep working; everything else only stops the tour
      const browserKey = e.type === 'keydown' && (e.metaKey || e.ctrlKey || /^F\d+$/.test(e.key));
      if (e.cancelable && e.type !== 'wheel' && !browserKey) e.preventDefault();
      onInterrupt && onInterrupt(e.type);
    };
    shieldHandler = stop;
    for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.addEventListener(t, stop, { capture: true, passive: false });
  },
  off() {
    if (!shieldHandler) return;
    for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart']) window.removeEventListener(t, shieldHandler, { capture: true });
    shieldHandler = null;
    shieldEl.classList.remove('is-on');
    document.documentElement.classList.remove('is-touring');
    if (!visible) setSyntheticHover(false);
  },
  get active() { return !!shieldHandler; },
};
