// PLACEHOLDER (shell agent): the real « Tableau de bord » is built by its page agent (SPEC §7.1).
// It only shows the head and the layout of the cards (crop/c109.png).
import { CalendarDays, Users, Siren, Calendar, ChevronDown, Download, HeartPulse, Stethoscope, Activity, ChartSpline } from 'lucide';
import { h, icon, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

export default {
  id: 'dashboard',
  render(ctx) {
    const hello = ctx.now().getHours() < 18 ? 'Bonjour' : 'Bonsoir';
    const head = pageHead({
      eyebrow: [h('span.status.ok.is-white.is-sm', '3 interventions en cours'), h('span', `${hello}, voici votre hôpital aujourd’hui`)],
      title: ['Bon retour,', h('br')],
      em: 'Inès',
      hero: true,
      actions: [
        h('button.btn', { type: 'button', 'data-hover': '' }, icon(Calendar, { size: 1 }), 'Ce mois-ci', icon(ChevronDown, { size: 0.9 })),
        h('button.btn', { type: 'button', 'data-hover': '', onClick: () => ctx.toast() }, 'Télécharger le rapport', icon(Download, { size: 1 })),
      ],
    });
    return h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 24.75rem', columnGap: '1.75rem', alignItems: 'start' } },
      h('div',
        head,
        h('div.grid.cols-3',
          phCard('Rendez-vous', { ic: CalendarDays, height: 7.6, kebab: false, order: 1 }),
          phCard('Patients actifs', { ic: Users, height: 7.6, kebab: false, order: 2 }),
          phCard('Alertes critiques', { ic: Siren, height: 7.6, kebab: false, order: 3 })),
        h('div.grid', { style: { gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr)', marginTop: 'var(--gap)' } },
          phCard('Activité opérationnelle', { ic: ChartSpline, height: 17, order: 4 }),
          phCard('Flux de patients', { ic: Activity, height: 17, order: 5 }))),
      h('div.stack',
        phCard('Moniteur patient', { ic: HeartPulse, height: 27, dark: true, kebab: false, order: 0 }),
        phCard('Équipe de garde', { ic: Stethoscope, height: 12, kebab: false, order: 6 })));
  },
};
