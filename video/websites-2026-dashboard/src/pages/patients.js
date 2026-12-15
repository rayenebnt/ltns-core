// PLACEHOLDER (shell agent): the real « Patients » is built by its page agent (SPEC §7.6).
import { Search, Upload, Users } from 'lucide';
import { h, icon, seg, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

export default {
  id: 'patients',
  render(ctx) {
    const p = ctx.page;
    const filters = seg(['Tous', 'Hospitalisés', 'Ambulatoire', 'Sortie prévue'], { label: 'Filtrer les patients' });
    return h('div',
      pageHead({ title: p.title, em: p.em, sub: p.sub }),
      h('div.row', { style: { marginBottom: 'var(--gap)', gap: '.75rem' } },
        filters,
        h('span.spacer'),
        h('label.input', { style: { width: '18rem' } }, icon(Search, { size: 1 }), h('input', { type: 'text', placeholder: 'Rechercher un patient' })),
        h('button.btn', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() }, icon(Upload, { size: 1 }), 'Exporter')),
      phCard('Patients', { ic: Users, height: 30 }));
  },
};
