// The two dropdowns of the top bar (SPEC §5.6): notifications (bell) and the profile menu.
import { HeartPulse, Users, FileText, Bell, CheckCheck, UserRound, Settings, LogOut } from 'lucide';
import { h, icon } from '../ui/dom.js';
import { ago } from '../ui/fmt.js';
import { NOTIFICATIONS, USER } from '../data/hospital.js';
import { openPopover, openMenu } from './popover.js';
import { register } from './registry.js';

const ICONS = { HeartPulse, Users, FileText };
// where each notification leads (by id, then by icon): [page id, params?]; the November report
// opens Rapports on its row (scrolled into view, pulsing)
const GO = { n1: ['dashboard'], n2: ['equipe'], n3: ['rapports', { focus: 'bilan-novembre' }] };
const GO_BY_ICON = { HeartPulse: ['dashboard'], Users: ['equipe'], FileText: ['rapports'] };
const NOTES = (NOTIFICATIONS || []).map((n) => ({
  id: n.id,
  icon: ICONS[n.icon] || Bell,
  tone: n.tone || 'accent',
  text: n.text,
  ago: ago(n.minutes),
  go: GO[n.id] || GO_BY_ICON[n.icon] || null,
}));

export function createMenus({ api, topbar }) {
  const read = new Set();

  function notifications(anchor) {
    const unread = () => NOTES.filter((n) => !read.has(n.id)).length;
    const count = h('span.notif-count');
    const markAll = h('button.btn.btn-sm.btn-ghost.notif-all', { type: 'button', 'data-hover': '' },
      icon(CheckCheck, { size: 0.95, stroke: 2 }), 'Tout marquer comme lu');
    const rows = NOTES.map((n) => h('button.notif-item', {
      type: 'button', 'data-hover': '', class: { 'is-unread': !read.has(n.id) },
      onClick: () => {
        read.add(n.id);
        sync();
        api.closeOverlays();
        if (n.go) setTimeout(() => api.navigate(...n.go), 120);
      },
    },
      h('span.notif-icon', { class: 'is-' + n.tone }, icon(n.icon, { size: 1, stroke: 1.9 })),
      h('span.notif-text', h('span.notif-title', n.text), h('span.notif-ago', n.ago)),
      h('span.notif-dot')));
    const sync = () => {
      const k = unread();
      count.textContent = k ? k + (k > 1 ? ' nouvelles' : ' nouvelle') : 'Tout est lu';
      rows.forEach((r, i) => r.classList.toggle('is-unread', !read.has(NOTES[i].id)));
      markAll.disabled = !k;
      topbar.setUnread(k);
    };
    markAll.addEventListener('click', () => {
      NOTES.forEach((n) => read.add(n.id));
      sync();
    });
    register('notifications.markAll', markAll);
    sync();
    const panel = h('div.notif',
      h('div.notif-head', h('span.notif-heading', 'Notifications'), count),
      h('div.notif-list', rows),
      h('div.notif-foot', markAll));
    return openPopover(anchor, panel, { align: 'end', width: 23, className: 'is-notif' });
  }

  function profile(anchor) {
    return openMenu(anchor, [
      { heading: `${USER.name} · ${USER.role}` },
      { label: 'Mon profil', icon: UserRound, onSelect: () => api.navigate('reglages', { focus: 'profil' }) },
      { label: 'Réglages', icon: Settings, onSelect: () => api.navigate('reglages') },
      '-',
      { label: 'Se déconnecter', icon: LogOut, tone: 'danger', onSelect: () => api.toast('Démonstration\u202F: la déconnexion est désactivée.') },
    ], { align: 'end', width: 15.5, className: 'is-profile' });
  }

  return { notifications, profile };
}
