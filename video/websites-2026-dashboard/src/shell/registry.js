// Named targets for the tour script: target('nav.equipe') -> the element, wherever it lives.
// The shell registers its own targets; pages register theirs with ctx.register(name, el) (removed
// when the page leaves) or simply put data-tour="name" on the element.
const map = new Map();

export function register(name, el) {
  map.set(name, el);
  return el;
}

export function unregister(name, el) {
  if (!el || map.get(name) === el) map.delete(name);
}

/** The element registered (or marked data-tour) under that name, if it is in the document. */
export function target(name) {
  const el = map.get(name);
  if (el && el.isConnected) return el;
  return document.querySelector(`[data-tour="${CSS.escape(name)}"]`);
}

/** Every name currently resolvable (registered or data-tour), sorted. */
export function targetNames() {
  const names = new Set();
  for (const [k, el] of map) if (el.isConnected) names.add(k);
  for (const el of document.querySelectorAll('[data-tour]')) names.add(el.getAttribute('data-tour'));
  return [...names].sort();
}
