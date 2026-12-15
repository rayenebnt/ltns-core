// DOM helpers shared by the shell and every page.
//
//   h('div.card.kpi', { 'data-hover': '', onClick: fn }, child, 'text', [more, children])
//   svg('path', { d: 'M0 0H10', 'stroke-width': 2 })
//   icon(LayoutGrid, { size: 1.15, stroke: 1.75 })        (import { LayoutGrid } from 'lucide')
//   seg([{ value: 'm', label: 'Mensuel' }, { value: 'w', label: 'Hebdo' }], { value: 'm', onChange })
//
// Props of h(): `class` (string, array or { name: bool }), `style` (string or object, '--vars' ok),
// `on<Event>` listeners (onClick, onPointerMove...), `ref` (called with the element), `text`
// (textContent), booleans (true -> empty attribute, false/null/undefined -> absent); everything
// else is set as an attribute (data-*, aria-*, href...). Properties of form fields (`value`,
// `checked`, `disabled` on inputs) are set as properties.
const SVG_NS = 'http://www.w3.org/2000/svg';
const PROP_KEYS = new Set(['value', 'checked', 'disabled', 'selected', 'indeterminate', 'tabIndex']);

function classString(c) {
  if (!c) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(classString).filter(Boolean).join(' ');
  return Object.keys(c).filter((k) => c[k]).join(' ');
}

function applyProps(el, props, isSvg) {
  if (!props) return;
  for (const key in props) {
    const v = props[key];
    if (key === 'class' || key === 'className') {
      const s = classString(v);
      if (s) isSvg ? el.setAttribute('class', s) : (el.className = s);
    } else if (key === 'style') {
      if (typeof v === 'string') el.style.cssText = v;
      else if (v) for (const p in v) {
        if (v[p] == null) continue;
        p.startsWith('--') ? el.style.setProperty(p, v[p]) : (el.style[p] = v[p]);
      }
    } else if (key === 'ref') {
      if (typeof v === 'function') v(el);
    } else if (key === 'text') {
      el.textContent = v == null ? '' : String(v);
    } else if (key.length > 2 && key[0] === 'o' && key[1] === 'n' && typeof v === 'function') {
      el.addEventListener(key.slice(2).toLowerCase(), v);
    } else if (!isSvg && PROP_KEYS.has(key)) {
      el[key] = v;
    } else if (v === true) {
      el.setAttribute(key, '');
    } else if (v != null && v !== false) {
      el.setAttribute(key, String(v));
    }
  }
}

function append(el, children) {
  for (const c of children) {
    if (c == null || c === false || c === true) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : String(c));
  }
}

/** h('tag#id.class1.class2', props?, ...children) -> HTMLElement */
export function h(tag, props, ...children) {
  if (props instanceof Node || typeof props === 'string' || typeof props === 'number' || Array.isArray(props)) {
    children.unshift(props);
    props = null;
  }
  const m = /^([a-z0-9-]*)((?:[#.][\w-]+)*)$/i.exec(tag) || [tag, tag, ''];
  const el = document.createElement(m[1] || 'div');
  if (m[2]) {
    for (const part of m[2].match(/[#.][\w-]+/g)) {
      if (part[0] === '#') el.id = part.slice(1);
      else el.classList.add(part.slice(1));
    }
  }
  if (props) {
    const cls = props.class ?? props.className;
    if (cls != null) {
      const extra = classString(cls);
      const { class: _a, className: _b, ...rest } = props;
      if (extra) el.classList.add(...extra.split(/\s+/).filter(Boolean));
      applyProps(el, rest, false);
    } else applyProps(el, props, false);
  }
  append(el, children);
  return el;
}

/** svg('circle', { cx: 12, cy: 12, r: 4 }, ...children) -> SVGElement */
export function svg(tag, attrs, ...children) {
  if (attrs instanceof Node || Array.isArray(attrs)) {
    children.unshift(attrs);
    attrs = null;
  }
  const el = document.createElementNS(SVG_NS, tag);
  applyProps(el, attrs, true);
  append(el, children);
  return el;
}

/**
 * A lucide icon as an inline SVG. `node` is a lucide icon node (import { Bell } from 'lucide').
 * size: rem number (1.15 -> 1.15rem) or any CSS length ('1em', default); stroke: stroke width.
 */
export function icon(node, { size = '1em', stroke = 1.75, className = '', label } = {}) {
  const s = typeof size === 'number' ? size + 'rem' : size;
  const el = document.createElementNS(SVG_NS, 'svg');
  el.setAttribute('viewBox', '0 0 24 24');
  el.setAttribute('width', s);
  el.setAttribute('height', s);
  el.setAttribute('fill', 'none');
  el.setAttribute('stroke', 'currentColor');
  el.setAttribute('stroke-width', String(stroke));
  el.setAttribute('stroke-linecap', 'round');
  el.setAttribute('stroke-linejoin', 'round');
  el.setAttribute('class', ('icon ' + className).trim());
  if (label) {
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', label);
  } else el.setAttribute('aria-hidden', 'true');
  const build = (parent, list) => {
    for (const [tag, attrs, kids] of list || []) {
      const c = document.createElementNS(SVG_NS, tag);
      for (const k in attrs) c.setAttribute(k, String(attrs[k]));
      if (kids && kids.length) build(c, kids);
      parent.appendChild(c);
    }
  };
  build(el, node);
  return el;
}

/** Remove every child of an element. */
export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}

/**
 * Segmented control with a sliding white thumb (the thumb slides with a spring; it is clipped with
 * clip-path, so no layout property is animated). options: [{ value, label }] or ['A', 'B'].
 * Returns the element; el.value (get/set) and el.set(value, { silent }) change the selection.
 * onChange(value) runs on a user (or synthetic cursor) click.
 */
export function seg(options, { value, onChange, label, size = '', className = '' } = {}) {
  const opts = options.map((o) => (typeof o === 'object' ? o : { value: o, label: String(o) }));
  let current = value ?? opts[0].value;
  const thumb = h('span.seg-thumb');
  const root = h('div.seg', { class: [size && 'seg-' + size, className], role: 'tablist', 'aria-label': label || null },
    h('span.seg-thumb-wrap', { 'aria-hidden': 'true' }, thumb));
  const buttons = opts.map((o) => {
    const b = h('button.seg-btn', {
      type: 'button', role: 'tab', 'data-hover': '', 'data-value': String(o.value),
      onClick: () => {
        if (o.value === current) return;
        set(o.value);
        onChange && onChange(o.value);
      },
    }, o.label);
    root.append(b);
    return b;
  });
  function place(animate) {
    const i = Math.max(0, opts.findIndex((o) => o.value === current));
    const b = buttons[i];
    buttons.forEach((x, j) => {
      x.classList.toggle('is-active', j === i);
      x.setAttribute('aria-selected', j === i ? 'true' : 'false');
    });
    const w = root.clientWidth - 2 * thumb.parentNode.offsetLeft;
    if (!w || !b.offsetWidth) return; // not laid out yet: the ResizeObserver places it later
    const l = b.offsetLeft - thumb.parentNode.offsetLeft;
    const r = w - l - b.offsetWidth;
    if (!animate) thumb.style.transition = 'none';
    thumb.style.clipPath = `inset(0 ${r}px 0 ${l}px round 999px)`;
    if (!animate) {
      thumb.getBoundingClientRect();
      thumb.style.transition = '';
    }
  }
  function set(v, { silent = true } = {}) {
    current = v;
    place(true);
    if (!silent && onChange) onChange(v);
  }
  const ro = new ResizeObserver(() => place(false));
  ro.observe(root);
  Object.defineProperty(root, 'value', { get: () => current, set: (v) => set(v) });
  root.set = set;
  requestAnimationFrame(() => place(false));
  return root;
}

/**
 * The head of a page, following the reveal conventions (ui/reveal.js):
 *   pageHead({ title: 'Annuaire de l’équipe', em: 'soignante', sub: '7 soignants dans 7 spécialités', actions: [button] })
 *   pageHead({ eyebrow: [chip, 'Bonsoir…'], title: ['Bon retour,', h('br')], em: 'Inès', hero: true })
 * title: text (a space is added before the italic word) or an array of nodes (used as is); em: the
 * italic serif word; after: text after it; sub: subtitle (text or node); eyebrow: small row above the
 * title; actions: buttons on the right, bottom-aligned; aside: anything else on the right (replaces
 * actions' wrapper, e.g. a column with a search field above a button).
 */
export function pageHead({ eyebrow, title = '', em, after, sub, actions, aside, hero = false, className = '' } = {}) {
  const lead = Array.isArray(title) ? title : em && title ? title + ' ' : title;
  return h('header.page-head', { class: [className, hero && 'is-hero'] },
    h('div.page-head-main',
      eyebrow ? h('div.page-eyebrow', eyebrow) : null,
      h('h1.page-title', { class: { 'is-hero': hero } }, lead, em ? h('em', em) : null, after || null),
      sub ? h('p.page-sub', sub) : null),
    aside || (actions ? h('div.page-actions', actions) : null));
}

/**
 * Text with the two characters Inter's latin subset lacks, drawn with Inter itself:
 * « 3ᵉ étage » → 3<sup class="ord">e</sup> étage, « SpO₂ » → SpO<sub class="sub">2</sub>.
 * Use it for any visible string that may hold ᵉ or ₂ (department locations, report titles, vitals):
 *   h('p.svc-loc', rich(d.location))
 */
export function rich(text) {
  const out = [];
  let last = 0;
  String(text).replace(/[ᵉ₂]/g, (ch, i, s) => {
    if (i > last) out.push(s.slice(last, i));
    out.push(ch === 'ᵉ' ? h('sup.ord', 'e') : h('sub.sub', '2'));
    last = i + 1;
    return ch;
  });
  if (last < String(text).length) out.push(String(text).slice(last));
  return out;
}
