// The pages of Vigie, in sidebar order. The shell (sidebar, breadcrumb, palette, keys 1–7) and the
// placeholder page (_stub.js, ONLY= builds) read this table; the page modules own their content.
// title + em: the page title and its italic serif word; sub: the subtitle (used by the placeholder);
// hint: the short line of the page in the palette.
import { LayoutGrid, CalendarDays, Users, Stethoscope, Hospital, ChartColumn, Settings } from 'lucide';

const S = ' '; // narrow no-break space (thousands, before : ; ! ?, inside « »)

export const NAV = [
  { id: 'dashboard', icon: LayoutGrid, label: 'Tableau de bord', title: 'Bon retour,', em: 'Inès',
    sub: 'Voici votre hôpital aujourd’hui', hint: 'Vue d’ensemble de l’hôpital' },
  { id: 'rendez-vous', icon: CalendarDays, label: 'Rendez-vous', title: 'Agenda du', em: 'jour', badge: 12,
    sub: '124 rendez-vous aujourd’hui · 12 à confirmer', hint: '124 rendez-vous aujourd’hui' },
  { id: 'patients', icon: Users, label: 'Patients', title: 'Suivi des', em: 'patients',
    sub: `3${S}860 patients actifs · 149 hospitalisés · 38 sorties prévues aujourd’hui`, hint: `3${S}860 patients actifs` },
  { id: 'equipe', icon: Stethoscope, label: 'Équipe soignante', title: 'Annuaire de l’équipe', em: 'soignante',
    sub: '7 soignants dans 7 spécialités · 5 de garde en ce moment', hint: '7 soignants · 5 de garde' },
  { id: 'services', icon: Hospital, label: 'Services', title: 'Vue d’ensemble des', em: 'services',
    sub: '6 services · 149 lits occupés sur 190 · mis à jour en direct', hint: '6 services · 149 lits occupés' },
  { id: 'rapports', icon: ChartColumn, label: 'Rapports', title: 'Rapports &', em: 'analyses',
    sub: 'Novembre 2026 · données consolidées à 17:40', hint: 'Novembre 2026' },
  { id: 'reglages', icon: Settings, label: 'Réglages', title: 'Réglages du', em: 'compte',
    sub: 'Profil, notifications, apparence et sécurité', hint: 'Profil, notifications, apparence' },
];

export const NAV_BY_ID = Object.fromEntries(NAV.map((n) => [n.id, n]));
export const DEFAULT_PAGE = 'dashboard';
