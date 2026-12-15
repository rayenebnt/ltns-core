// Small helpers of the shell: timing, easing, a shared animation-frame ticker, events.
export const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
export const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

export const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// minimum-jerk profile: the natural speed curve of a hand moving a mouse
export const minJerk = (t) => t * t * t * (10 + t * (-15 + 6 * t));

/** True on Apple platforms (the palette shortcut is shown « ⌘K » there, « Ctrl K » elsewhere). */
export const isMac = () => /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');

// one requestAnimationFrame loop shared by every continuous animation (monitor traces, clocks...)
const subs = new Set();
let rafId = 0;
let last = 0;
function tick(now) {
  const dt = last ? Math.min(64, now - last) : 16.7;
  last = now;
  for (const fn of [...subs]) {
    try { fn(now, dt); } catch (err) { console.error(err); subs.delete(fn); }
  }
  rafId = subs.size ? requestAnimationFrame(tick) : 0;
  if (!rafId) last = 0;
}
/** Calls fn(now, dt) on every frame until the returned function is called. */
export function onFrame(fn) {
  subs.add(fn);
  if (!rafId) rafId = requestAnimationFrame(tick);
  return () => subs.delete(fn);
}

/** Tiny event hub: on(name, fn) -> off; emit(name, detail). Also mirrored as window 'vigie:<name>' events. */
const hub = new Map();
export function on(name, fn) {
  if (!hub.has(name)) hub.set(name, new Set());
  hub.get(name).add(fn);
  return () => hub.get(name).delete(fn);
}
export function emit(name, detail) {
  for (const fn of [...(hub.get(name) || [])]) {
    try { fn(detail); } catch (err) { console.error(err); }
  }
  window.dispatchEvent(new CustomEvent('vigie:' + name, { detail }));
}
