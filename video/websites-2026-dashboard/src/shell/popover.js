// Glass popovers anchored to a button: menus (ctx.menu), the notifications panel, the profile menu.
// One at a time; closes on Échap, on a click outside, or when an item is chosen. Opens with a
// scale + blur spring.
import { Check } from 'lucide';
import { h, icon } from '../ui/dom.js';
import { rem } from './util.js';

let layer = null;
let open = null; // { el, anchor, onClose }

export function initPopovers(root) {
  layer = root;
  document.addEventListener('pointerdown', (e) => {
    if (!open) return;
    if (open.el.contains(e.target) || (open.anchor && open.anchor.contains(e.target))) return;
    closePopover();
  }, true);
  window.addEventListener('resize', () => closePopover({ instant: true }));
}

export function isPopoverOpen() {
  return !!open;
}

/** Close the open popover (animated unless instant). */
export function closePopover({ instant = false } = {}) {
  if (!open) return false;
  const { el, anchor, onClose } = open;
  open = null;
  anchor && anchor.classList.remove('is-open');
  anchor && anchor.setAttribute('aria-expanded', 'false');
  onClose && onClose();
  if (instant) el.remove();
  else {
    el.classList.remove('is-in');
    el.classList.add('is-out');
    setTimeout(() => el.remove(), 180);
  }
  return true;
}

/**
 * Open `content` in a glass popover under `anchor`.
 * opts: align 'start' | 'end' (edge of the anchor the popover lines up with), width (rem),
 * className, onClose. Toggles: opening again from the same anchor closes it.
 */
export function openPopover(anchor, content, { align = 'start', width = null, className = '', onClose = null, gap = 0.6 } = {}) {
  if (open && open.anchor === anchor) {
    closePopover();
    return null;
  }
  closePopover({ instant: true });
  const el = h('div.popover', { class: className, role: 'dialog' }, content);
  if (width) el.style.width = width + 'rem';
  layer.append(el);
  const r = anchor.getBoundingClientRect();
  const R = rem();
  const w = el.offsetWidth;
  let left = align === 'end' ? r.right - w : r.left;
  left = Math.max(R, Math.min(innerWidth - w - R, left));
  el.style.left = left + 'px';
  el.style.top = r.bottom + gap * R + 'px';
  el.style.transformOrigin = `${align === 'end' ? w - Math.min(r.width / 2, w / 2) : Math.min(r.width / 2, w / 2)}px 0`;
  anchor.classList.add('is-open');
  anchor.setAttribute('aria-expanded', 'true');
  open = { el, anchor, onClose };
  requestAnimationFrame(() => el.classList.add('is-in'));
  return el;
}

/**
 * A menu of choices. items: [{ label, value, icon, hint, checked, tone: 'danger', onSelect }] or '-'
 * for a separator. opts.onSelect(value, item) runs after the item's own onSelect.
 * Returns the popover element (null when the call closed an open menu of the same anchor).
 */
export function openMenu(anchor, items, opts = {}) {
  const list = h('div.menu', { role: 'menu' });
  const buttons = [];
  for (const it of items) {
    if (it === '-' || it.separator) {
      list.append(h('div.menu-sep', { role: 'separator' }));
      continue;
    }
    if (it.heading) {
      list.append(h('div.menu-heading', it.heading));
      continue;
    }
    const b = h('button.menu-item', {
      type: 'button', role: 'menuitem', 'data-hover': '', class: { 'is-danger': it.tone === 'danger', 'is-checked': !!it.checked },
      onClick: () => {
        closePopover();
        it.onSelect && it.onSelect(it.value, it);
        opts.onSelect && opts.onSelect(it.value, it);
      },
    },
      it.icon ? icon(it.icon, { size: 1, stroke: 1.8, className: 'menu-icon' }) : null,
      h('span.menu-label', it.label),
      it.hint ? h('span.menu-hint', it.hint) : null,
      it.checked ? icon(Check, { size: 0.95, stroke: 2.2, className: 'menu-check' }) : null);
    buttons.push(b);
    list.append(b);
  }
  // keyboard: ↑ ↓ move the focus, Entrée chooses (the buttons do it natively)
  list.addEventListener('keydown', (e) => {
    const i = buttons.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const n = buttons.length;
      const j = i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n;
      buttons[j].focus();
    }
  });
  return openPopover(anchor, list, { align: opts.align || 'start', width: opts.width || null, className: 'is-menu ' + (opts.className || ''), onClose: opts.onClose });
}
