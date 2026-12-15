// Hover engine: CSS :hover is never used. On every pointermove (the real mouse or the synthetic
// cursor of the tour) the element under the point is found and `is-hover` is set on each of its
// ancestors that carry [data-hover] (and removed everywhere else). The layers of the synthetic
// cursor and of the tour's input shield ([data-hover-skip]) are looked through.
//
// [data-tip="Texte"] on a hovered element shows the shared tooltip (data-tip-pos: top | right |
// bottom | left, default top).
import { h } from '../ui/dom.js';

let active = [];
let point = null; // last known pointer position (client px)
let frame = 0;
let synthetic = false; // true while the tour drives the pointer: real moves are ignored
let tipEl = null;
let tipFor = null;

export function elementAt(x, y) {
  for (const el of document.elementsFromPoint(x, y)) {
    if (el.closest('[data-hover-skip]')) continue;
    return el;
  }
  return null;
}

function apply() {
  frame = 0;
  const el = point ? elementAt(point.x, point.y) : null;
  const chain = [];
  for (let n = el; n && n !== document.documentElement; n = n.parentElement) {
    if (n.hasAttribute('data-hover')) chain.push(n);
  }
  for (const n of active) if (!chain.includes(n)) n.classList.remove('is-hover');
  for (const n of chain) if (!active.includes(n)) n.classList.add('is-hover');
  active = chain;
  updateTip(el && el.closest('[data-tip]'));
}

function schedule() {
  if (!frame) frame = requestAnimationFrame(apply);
}

/** Re-evaluate at the last pointer position (after the DOM moved under a still pointer). */
export function refreshHover() {
  if (point) schedule();
}

export function clearHover() {
  point = null;
  for (const n of active) n.classList.remove('is-hover');
  active = [];
  updateTip(null);
}

/** While the tour runs, only synthetic (untrusted) pointer events move the hover state. */
export function setSyntheticHover(on) {
  synthetic = on;
}

function updateTip(target) {
  if (target === tipFor) return;
  tipFor = target;
  if (!tipEl) return;
  if (!target || !target.getAttribute('data-tip')) {
    tipEl.classList.remove('is-on');
    return;
  }
  tipEl.textContent = target.getAttribute('data-tip');
  let pos = target.getAttribute('data-tip-pos') || 'top';
  const r = target.getBoundingClientRect();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const gap = 0.55 * rem;
  // keep the tooltip inside the window (8 px margin): flip a side tooltip, slide a top/bottom one
  const m = 8;
  const w = tipEl.offsetWidth;
  if (pos === 'right' && r.right + gap + w > innerWidth - m) pos = 'left';
  else if (pos === 'left' && r.left - gap - w < m) pos = 'right';
  let x, y;
  if (pos === 'right') { x = r.right + gap; y = r.top + r.height / 2; }
  else if (pos === 'left') { x = r.left - gap; y = r.top + r.height / 2; }
  else if (pos === 'bottom') { x = r.left + r.width / 2; y = r.bottom + gap; }
  else { x = r.left + r.width / 2; y = r.top - gap; }
  if (pos === 'top' || pos === 'bottom') x = Math.min(Math.max(x, w / 2 + m), innerWidth - w / 2 - m);
  tipEl.dataset.pos = pos;
  tipEl.style.left = x + 'px';
  tipEl.style.top = y + 'px';
  tipEl.classList.remove('is-on');
  void tipEl.offsetWidth;
  tipEl.classList.add('is-on');
}

export function initHover() {
  tipEl = h('div.tooltip.hover-tip', { role: 'tooltip', 'data-hover-skip': '' });
  document.body.append(tipEl);
  const onMove = (e) => {
    if (e.pointerType === 'touch') return;
    if (synthetic && e.isTrusted) return;
    point = { x: e.clientX, y: e.clientY };
    schedule();
  };
  window.addEventListener('pointermove', onMove, { capture: true, passive: true });
  window.addEventListener('pointerdown', onMove, { capture: true, passive: true });
  // the pointer left the window
  document.documentElement.addEventListener('pointerleave', (e) => {
    if (synthetic && e.isTrusted) return;
    clearHover();
  });
  window.addEventListener('blur', () => { if (!synthetic) clearHover(); });
  // content scrolled under a still pointer
  window.addEventListener('scroll', refreshHover, { capture: true, passive: true });
}
