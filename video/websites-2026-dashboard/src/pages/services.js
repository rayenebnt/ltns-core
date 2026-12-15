// PLACEHOLDER (shell agent): the real « Services » is built by its page agent (SPEC §7.3).
import { Hospital, Bed, Stethoscope, Timer } from 'lucide';
import { h, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

const DEPTS = ['Cardiologie', 'Neurologie', 'Pédiatrie', 'Orthopédie', 'Urgences', 'Oncologie'];

export default {
  id: 'services',
  render(ctx) {
    const p = ctx.page;
    return h('div',
      pageHead({ title: p.title, em: p.em, sub: p.sub }),
      h('div.grid.cols-4',
        phCard('Services', { ic: Hospital, height: 4.5, kebab: false }),
        phCard('Lits occupés', { ic: Bed, height: 4.5, kebab: false }),
        phCard('Soignants en poste', { ic: Stethoscope, height: 4.5, kebab: false }),
        phCard('Attente moyenne', { ic: Timer, height: 4.5, kebab: false })),
      h('div.grid.cols-3', { style: { marginTop: 'var(--gap)' } }, DEPTS.map((d) => phCard(d, { height: 15 }))));
  },
};
