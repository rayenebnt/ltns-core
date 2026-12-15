// PLACEHOLDER (shell agent): the real « Équipe soignante » is built by its page agent (SPEC §7.2).
import { Search, Plus, ChartPie, Clock } from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

const CHIPS = [['Tous', 7], ['Cardiologie', 1], ['Neurologie', 1], ['Pédiatrie', 1], ['Orthopédie', 1], ['Anatomopathologie', 1], ['Urgences', 1], ['Oncologie', 1]];

export default {
  id: 'equipe',
  render(ctx) {
    const p = ctx.page;
    const head = pageHead({
      title: p.title, em: p.em, sub: p.sub,
      aside: h('div.page-actions', { style: { flexDirection: 'column', alignItems: 'flex-end' } },
        h('label.input', { style: { width: '20rem' } }, icon(Search, { size: 1 }), h('input', { type: 'text', placeholder: 'Rechercher un nom, un rôle, un service' })),
        h('button.btn.btn-primary', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() }, icon(Plus, { size: 1, stroke: 2 }), 'Ajouter un soignant')),
    });
    const chips = h('div.chips', CHIPS.map(([label, n], i) =>
      h('button.chip', { type: 'button', 'data-hover': '', class: { 'is-active': i === 0 } }, label, h('span.count', String(n)))));
    const cards = Array.from({ length: 6 }, (_, i) => phCard('Soignant ' + (i + 1), { height: 15.5, kebab: false }));
    return h('div',
      head,
      h('div', { style: { marginBottom: 'var(--gap)' } }, chips),
      h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 21rem', gap: 'var(--gap)', alignItems: 'start' } },
        h('div.grid.cols-3', cards),
        h('div.stack',
          phCard('Couverture des gardes', { ic: ChartPie, height: 17, kebab: false }),
          phCard('Prochaine relève', { ic: Clock, height: 6, kebab: false }))));
  },
};
