// PLACEHOLDER (shell agent): the real « Réglages » is built by its page agent (SPEC §7.7).
import { User, Bell, Palette, ShieldCheck, Info } from 'lucide';
import { h, pageHead } from '../ui/dom.js';
import { phCard } from './_stub.js';

export default {
  id: 'reglages',
  render(ctx) {
    const p = ctx.page;
    return h('div',
      pageHead({ title: p.title, em: p.em, sub: p.sub }),
      h('div.grid.cols-2',
        phCard('Profil', { ic: User, height: 9, kebab: false }),
        phCard('Notifications', { ic: Bell, height: 9, kebab: false }),
        phCard('Apparence', { ic: Palette, height: 9, kebab: false }),
        phCard('Sécurité', { ic: ShieldCheck, height: 9, kebab: false }),
        phCard('À propos de Vigie', { ic: Info, height: 5, kebab: false, className: 'span-2' })));
  },
};
