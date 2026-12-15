// PLACEHOLDER (shell agent): the real « Rendez-vous » is built by its page agent (SPEC §7.5).
import { CalendarDays, CalendarClock, ClipboardList } from 'lucide';
import { h, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

export default {
  id: 'rendez-vous',
  render(ctx) {
    const p = ctx.page;
    return h('div',
      pageHead({ title: p.title, em: p.em, sub: p.sub }),
      h('div', { style: { display: 'grid', gridTemplateColumns: '17rem minmax(0, 1fr) 19rem', gap: 'var(--gap)', alignItems: 'start' } },
        phCard('Novembre 2026', { ic: CalendarDays, height: 15, kebab: false }),
        phCard('Journée', { ic: CalendarClock, height: 32 }),
        phCard('À confirmer', { ic: ClipboardList, height: 26, kebab: false })));
  },
};
