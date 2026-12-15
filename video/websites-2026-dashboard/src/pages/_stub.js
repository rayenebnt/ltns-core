// Placeholder page. ONLY=<id> builds replace every other page module with this file, so it renders
// a generic page for whatever page it stands for: the head comes from the nav table (ctx.page), the
// body is a few empty glass cards. Its helpers (phCard, phGrid) also serve the placeholder modules.
import { MoreVertical } from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';

/**
 * An empty glass card: phCard('Flux de patients', { ic: Activity, height: 14, dark, order, kebab })
 * height: rem of the hatched body; order: data-order for the reveal; style/className: extra.
 */
export function phCard(title, { ic, height = 8, dark = false, order, kebab = true, className = '', style } = {}) {
  return h('section.card', { class: [dark && 'is-dark', className], 'data-order': order, style },
    h('div.card-head',
      ic ? h('span.icon-dot', icon(ic, { size: 1, stroke: 1.8 })) : null,
      h('h2.card-title', title),
      kebab ? h('div.card-actions', h('button.kebab', { type: 'button', 'data-hover': '', 'aria-label': 'Plus d’options' }, icon(MoreVertical, { size: 1, stroke: 2 }))) : null),
    h('div.card-empty', { style: { minHeight: height + 'rem' } }));
}

/** A grid of placeholder cards: phGrid(3, ['Titre', { height: 6 }], …) */
export function phGrid(cols, ...cards) {
  return h('div.grid', { class: 'cols-' + cols }, cards.map(([t, o]) => phCard(t, o)));
}

export default {
  id: 'stub',
  render(ctx) {
    const p = ctx.page || { title: 'Page en', em: 'construction' };
    return h('div.page-stub',
      pageHead({ title: p.title, em: p.em, sub: p.sub || p.hint }),
      phGrid(3, ['Indicateur', { height: 5 }], ['Indicateur', { height: 5 }], ['Indicateur', { height: 5 }]),
      h('div.grid', { style: { gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)', marginTop: 'var(--gap)' } },
        phCard('Vue détaillée', { height: 16 }), phCard('En bref', { height: 16 })));
  },
};
