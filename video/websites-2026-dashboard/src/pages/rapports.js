// PLACEHOLDER (shell agent): the real « Rapports » is built by its page agent (SPEC §7.4).
import { Wallet, Clock, Activity, Star, ChartArea, ChartBar, Grid3x3, ChartPie, FileText, Download } from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

export default {
  id: 'rapports',
  render(ctx) {
    const p = ctx.page;
    return h('div',
      pageHead({
        title: p.title, em: p.em, sub: p.sub,
        actions: [h('button.btn.btn-primary', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() }, 'Exporter', icon(Download, { size: 1 }))],
      }),
      h('div.grid.cols-4',
        phCard('Recettes du mois', { ic: Wallet, height: 4.5, kebab: false }),
        phCard('Durée moyenne de séjour', { ic: Clock, height: 4.5, kebab: false }),
        phCard('Taux de réhospitalisation', { ic: Activity, height: 4.5, kebab: false }),
        phCard('Satisfaction des patients', { ic: Star, height: 4.5, kebab: false })),
      h('div.grid.cols-3', { style: { marginTop: 'var(--gap)' } },
        phCard('Recettes et dépenses', { ic: ChartArea, height: 15, className: 'span-2' }),
        phCard('Admissions par service', { ic: ChartBar, height: 15 }),
        phCard('Occupation des lits', { ic: Grid3x3, height: 12 }),
        phCard('Motifs de réhospitalisation', { ic: ChartPie, height: 12 }),
        phCard('Rapports récents', { ic: FileText, height: 12 })));
  },
};
