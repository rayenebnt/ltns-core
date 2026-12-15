// Toast (SPEC §5.6): a glass pill at the bottom centre, 3.5 s. A new toast replaces the current one.
import { Info, Check, TriangleExclamationPoint } from 'lucide';
import { h, icon } from '../ui/dom.js';

export const DEMO_MESSAGE = 'Démonstration\u202F: Vigie est un concept fictif imaginé par LTNS°.';
const ICONS = { info: Info, ok: Check, warn: TriangleExclamationPoint };

let layer = null;
let current = null;

export function initToast(root) {
  layer = root;
}

/** toast(text = DEMO_MESSAGE, { tone: 'info' | 'ok' | 'warn', duration: 3500 }) */
export function toast(text = DEMO_MESSAGE, { tone = 'info', duration = 3500 } = {}) {
  if (current) dismiss(current);
  const el = h('div.toast', { role: 'status', 'aria-live': 'polite', class: 'is-' + tone },
    h('span.toast-icon', icon(ICONS[tone] || Info, { size: 0.95, stroke: 2.1 })),
    h('span.toast-text', text || DEMO_MESSAGE));
  layer.append(el);
  requestAnimationFrame(() => el.classList.add('is-in'));
  const entry = { el, timer: setTimeout(() => dismiss(entry), duration) };
  current = entry;
  return entry;
}

function dismiss(entry) {
  clearTimeout(entry.timer);
  if (current === entry) current = null;
  entry.el.classList.remove('is-in');
  entry.el.classList.add('is-out');
  setTimeout(() => entry.el.remove(), 260);
}
