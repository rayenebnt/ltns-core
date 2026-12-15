// Every figure of Vigie, in one place (SPEC §8). ALL FICTIONAL: the hospital, the town, the people
// and the numbers are invented for the concept (generic French names, no real person or place).
// Pages read from here so they agree with each other (dashboard, équipe, services, rapports…).
//
// Conventions: times 'HH:MM' (24 h), percentages in percent (72 = 72 %) unless the name says
// `ratio` (0..1), money in euros, statuses as keys of STATUS / PATIENT_STATUS (each with a French
// label and a tone: 'ok' | 'accent' | 'warn' | 'danger' | 'rose' | 'grey' -> var(--ok) etc.).
import { MONTHS, dec, int, pct, eur, unit, NBSP } from '../ui/fmt.js';

/* ---------------------------------------------------------------------------------------------- */
/* Hospital, day, user                                                                            */
/* ---------------------------------------------------------------------------------------------- */

export const HOSPITAL = { name: 'Centre hospitalier de Valombre', short: 'CH de Valombre', town: 'Valombre' };

// The day the data describes (the clock of the top bar may show the real time).
export const TODAY = { year: 2026, month: 10, day: 16, weekday: 'lundi', label: 'lun. 16 nov.', time: '17:41' };

export const USER = {
  id: 'ines',
  avatar: 'ines',
  name: 'Inès Morel',
  firstName: 'Inès',
  title: 'Dr Inès Morel',
  role: 'Directrice médicale',
  hospital: HOSPITAL.name,
  twoFactor: true,
};

/* ---------------------------------------------------------------------------------------------- */
/* Statuses                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

// tone: colour token of charts / avatars ('ok', 'accent', 'warn', 'rose', 'grey', 'danger');
// pill: class of the kit's status pill (`.status.<pill>` in style.css: 'accent' is called 'info' there).
const tone = (t) => ({ tone: t, pill: t === 'accent' ? 'info' : t, color: `var(--${t})`, soft: `var(--${t}-soft)` });

/** Care-team statuses (providers): label, tone, pill, colour, soft background. */
export const STATUS = {
  disponible: { key: 'disponible', label: 'Disponible', ...tone('ok') },
  bloc: { key: 'bloc', label: 'Au bloc', ...tone('accent') },
  pause: { key: 'pause', label: 'En pause', ...tone('warn') },
  conge: { key: 'conge', label: 'En congé', ...tone('rose') },
  absent: { key: 'absent', label: 'Absent', ...tone('grey') },
};
/** Order of the « Couverture des gardes » donut and legend. */
export const STATUS_ORDER = ['disponible', 'bloc', 'pause', 'conge', 'absent'];

/** Patient statuses. */
export const PATIENT_STATUS = {
  stable: { key: 'stable', label: 'Stable', ...tone('ok') },
  surveillance: { key: 'surveillance', label: 'Surveillance', ...tone('warn') },
  critique: { key: 'critique', label: 'Critique', ...tone('danger') },
  sortie: { key: 'sortie', label: 'Sortie prévue', ...tone('accent') },
  ambulatoire: { key: 'ambulatoire', label: 'Ambulatoire', ...tone('grey') },
};

/* ---------------------------------------------------------------------------------------------- */
/* Care team                                                                                      */
/* ---------------------------------------------------------------------------------------------- */

/**
 * The seven providers (« Équipe soignante »), in the order of the directory.
 * shift: { start, end } or null (« Hors planning aujourd’hui »); onDuty: « de garde » (5 of 7).
 */
export const PROVIDERS = [
  { id: 'rousseau', name: 'Dr Clara Rousseau', firstName: 'Clara', lastName: 'Rousseau', role: 'Anatomopathologiste', department: 'Anatomopathologie', departmentId: 'anatomopathologie', status: 'disponible', rating: 4.9, patientsToday: 12, years: 14, shift: { start: '12:00', end: '20:00' }, location: 'Laboratoire d’anatomopathologie' },
  { id: 'lambert', name: 'Dr Hugo Lambert', firstName: 'Hugo', lastName: 'Lambert', role: 'Chirurgien orthopédiste', department: 'Orthopédie', departmentId: 'orthopedie', status: 'absent', rating: 4.7, patientsToday: 0, years: 9, shift: null, location: 'Bloc 2' },
  { id: 'fontaine', name: 'Dr Léa Fontaine', firstName: 'Léa', lastName: 'Fontaine', role: 'Cardiologue', department: 'Cardiologie', departmentId: 'cardiologie', status: 'bloc', rating: 4.95, patientsToday: 18, years: 21, shift: { start: '08:00', end: '20:00' }, location: 'Salle de cathé 2' },
  { id: 'benali', name: 'Dr Nadia Benali', firstName: 'Nadia', lastName: 'Benali', role: 'Neurologue', department: 'Neurologie', departmentId: 'neurologie', status: 'disponible', rating: 4.85, patientsToday: 9, years: 11, shift: { start: '13:00', end: '21:00' }, location: 'UNV' },
  { id: 'girard', name: 'Dr Thomas Girard', firstName: 'Thomas', lastName: 'Girard', role: 'Pédiatre', department: 'Pédiatrie', departmentId: 'pediatrie', status: 'pause', rating: 4.8, patientsToday: 15, years: 7, shift: { start: '07:00', end: '19:00' }, location: 'Néonatalogie' },
  { id: 'haddad', name: 'Dr Karim Haddad', firstName: 'Karim', lastName: 'Haddad', role: 'Urgentiste', department: 'Urgences', departmentId: 'urgences', status: 'disponible', rating: 4.75, patientsToday: 23, years: 12, shift: { start: '14:00', end: '22:00' }, location: 'Déchocage' },
  { id: 'marchand', name: 'Dr Élise Marchand', firstName: 'Élise', lastName: 'Marchand', role: 'Oncologue', department: 'Oncologie', departmentId: 'oncologie', status: 'conge', statusNote: 'jusqu’au 23 nov.', rating: 4.9, patientsToday: 0, years: 16, shift: null, location: 'Hôpital de jour' },
].map((p) => ({
  ...p,
  avatar: p.id,
  onDuty: ['disponible', 'bloc', 'pause'].includes(p.status),
  ratingText: dec(p.rating, 2), // '4,90'
  experienceText: unit(p.years, 'ans'), // '14 ans' (odometer-ready, U+00A0)
  patientsText: int(p.patientsToday),
  shiftText: p.shift ? `Garde ${p.shift.start}–${p.shift.end}` : p.status === 'conge' ? `En congé ${p.statusNote}` : 'Hors planning aujourd’hui',
}));

export const providerById = (id) => PROVIDERS.find((p) => p.id === id);

/** Counts per status (donut « Couverture des gardes »): disponible 3, bloc 1, pause 1, conge 1, absent 1. */
export const STATUS_COUNTS = Object.fromEntries(STATUS_ORDER.map((k) => [k, PROVIDERS.filter((p) => p.status === k).length]));

/** « 7 soignants dans 7 spécialités · 5 de garde en ce moment » */
export const TEAM_SUMMARY = { providers: PROVIDERS.length, services: 7, onDuty: PROVIDERS.filter((p) => p.onDuty).length };

/** Filter chips of the directory, in this order (count = providers in that service). */
export const PROVIDER_CHIPS = [
  { id: 'all', label: 'Tous' },
  { id: 'cardiologie', label: 'Cardiologie' },
  { id: 'neurologie', label: 'Neurologie' },
  { id: 'pediatrie', label: 'Pédiatrie' },
  { id: 'orthopedie', label: 'Orthopédie' },
  { id: 'anatomopathologie', label: 'Anatomopathologie' },
  { id: 'urgences', label: 'Urgences' },
  { id: 'oncologie', label: 'Oncologie' },
].map((c) => ({ ...c, count: c.id === 'all' ? PROVIDERS.length : PROVIDERS.filter((p) => p.departmentId === c.id).length }));

/**
 * Dashboard « Équipe de garde » (5 rows, chip « 5 de garde », like the directory's « 5 de garde en ce
 * moment »): provider id + where they are now. Every shift above contains the fictional now (17:41).
 * The status shown is the provider's status above (Fontaine « Au bloc » in the cath lab, Benali
 * « Disponible » at the UNV), so the dashboard and the directory always agree.
 */
export const ON_CALL = [
  { id: 'fontaine', place: 'Salle de cathé 2' },
  { id: 'haddad', place: 'Déchocage' },
  { id: 'benali', place: 'UNV' },
  { id: 'girard', place: 'Néonatalogie' },
  { id: 'rousseau', place: 'Laboratoire' },
].map((r) => ({ ...r, provider: providerById(r.id), subtitle: `${providerById(r.id).role} · ${r.place}` }));
export const ON_CALL_READY = ON_CALL.length; // « 5 de garde »

/** Night team (relève de 19:00): avatars only. */
export const NIGHT_TEAM = [
  { id: 'ouali', avatar: 'ouali', name: 'Dr Sami Ouali', role: 'Urgentiste' },
  { id: 'perrin', avatar: 'perrin', name: 'Dr Julie Perrin', role: 'Anesthésiste-réanimatrice' },
  { id: 'aubert', avatar: 'aubert', name: 'Dr Antoine Aubert', role: 'Cardiologue' },
];
export const NEXT_HANDOVER = { time: '19:00', label: 'Prochaine relève' };

/* ---------------------------------------------------------------------------------------------- */
/* Services (departments)                                                                         */
/* ---------------------------------------------------------------------------------------------- */

/**
 * Six departments with beds. occupancy: ratio 0..1; occupancyPct: rounded percent; tone 'warn'
 * (≥ 80 %, « Chargé ») or 'accent' (« Confortable »); week: occupancy % of the last 7 days (lun.→dim.),
 * ending today. icon: name of the lucide icon.
 */
export const DEPARTMENTS = [
  { id: 'cardiologie', name: 'Cardiologie', location: '3ᵉ étage · aile est', beds: { used: 35, total: 40 }, staff: { on: 26, total: 30 }, wait: 18, head: 'fontaine', icon: 'HeartPulse', week: [82, 85, 84, 88, 86, 87, 88] },
  { id: 'neurologie', name: 'Neurologie', location: '4ᵉ étage · aile nord', beds: { used: 19, total: 28 }, staff: { on: 18, total: 22 }, wait: 24, head: 'benali', icon: 'Brain', week: [64, 66, 71, 67, 70, 66, 68] },
  { id: 'pediatrie', name: 'Pédiatrie', location: '2ᵉ étage · aile jardin', beds: { used: 21, total: 32 }, staff: { on: 20, total: 24 }, wait: 12, head: 'girard', icon: 'Baby', week: [71, 69, 64, 67, 62, 65, 66] },
  { id: 'orthopedie', name: 'Orthopédie', location: '5ᵉ étage · aile ouest', beds: { used: 20, total: 24 }, staff: { on: 15, total: 18 }, wait: 27, head: 'lambert', icon: 'Bone', week: [77, 80, 86, 82, 80, 84, 83] },
  { id: 'urgences', name: 'Urgences', location: 'Rez-de-chaussée · accès ambulances', beds: { used: 33, total: 36 }, staff: { on: 34, total: 38 }, wait: 31, head: 'haddad', icon: 'Ambulance', week: [86, 90, 88, 94, 91, 89, 92] },
  { id: 'oncologie', name: 'Oncologie', location: '6ᵉ étage · hôpital de jour', beds: { used: 21, total: 30 }, staff: { on: 22, total: 26 }, wait: 9, head: 'marchand', icon: 'Ribbon', week: [75, 72, 70, 74, 69, 71, 70] },
].map((d) => {
  const occupancy = d.beds.used / d.beds.total;
  const charged = occupancy >= 0.8;
  return {
    ...d,
    occupancy,
    occupancyPct: Math.round(occupancy * 100),
    occupancyText: pct(occupancy * 100), // '88 %'
    load: charged ? 'charge' : 'confortable',
    loadLabel: charged ? 'Chargé' : 'Confortable',
    tone: charged ? 'warn' : 'accent',
    pill: charged ? 'warn' : 'info', // `.status.<pill>` of the kit
    waitText: unit(d.wait, 'min'),
    headProvider: providerById(d.head),
  };
});

/** KPI cards of « Services »: 6 services, 149 / 190 beds (78 %), 135 staff (+4 % since the handover), 20 min wait (6 % faster). */
export const DEPARTMENT_TOTALS = (() => {
  const used = DEPARTMENTS.reduce((a, d) => a + d.beds.used, 0);
  const total = DEPARTMENTS.reduce((a, d) => a + d.beds.total, 0);
  return {
    count: DEPARTMENTS.length,
    beds: { used, total },
    occupancyPct: Math.round((used / total) * 100), // 78
    above85: DEPARTMENTS.filter((d) => d.occupancy > 0.85).length, // 2
    staff: DEPARTMENTS.reduce((a, d) => a + d.staff.on, 0), // 135
    staffDelta: 4, // « ↗ 4 % depuis la relève »
    wait: Math.round(DEPARTMENTS.reduce((a, d) => a + d.wait, 0) / DEPARTMENTS.length), // 20
    waitFaster: 6, // « 6 % plus rapide que la semaine dernière »
  };
})();

/* ---------------------------------------------------------------------------------------------- */
/* Patients                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

/**
 * The ten patients (« Suivi des patients »). kind: 'hospitalise' | 'ambulatoire' (filter chips);
 * dischargeToday: « Sortie prévue ». vitals: current values; trend: heart rate over the last 12 h
 * (12 points, for the « constantes » sparkline); timeline: the stay, oldest first.
 */
export const PATIENTS = [
  {
    id: 'duval', name: 'Marc Duval', age: 64, sex: 'H', departmentId: 'cardiologie', service: 'Cardiologie', room: 'RÉA-04', reason: 'post-op · pontage coronarien', status: 'stable', kind: 'hospitalise', doctor: 'fontaine', admitted: '2026-11-12', admittedText: '12 nov.',
    vitals: { hr: 72, spo2: 98, sys: 121, dia: 78, rr: 16, temp: 36.8 }, trend: [84, 81, 79, 80, 77, 76, 75, 76, 74, 73, 73, 72],
    timeline: [
      { date: '12 nov.', time: '07:40', label: 'Admission', detail: 'Cardiologie · bilan pré-opératoire' },
      { date: '12 nov.', time: '09:15', label: 'Bloc', detail: 'Pontage coronarien triple' },
      { date: '12 nov.', time: '14:30', label: 'Réanimation', detail: 'RÉA-04 · surveillance continue' },
      { date: '14 nov.', time: '08:00', label: 'Extubation', detail: 'Ventilation spontanée' },
      { date: '17 nov.', time: '', label: 'Retour en service', detail: 'Cardiologie · prévu', upcoming: true },
    ],
  },
  {
    id: 'lefevre', name: 'Jeanne Lefèvre', age: 71, sex: 'F', departmentId: 'cardiologie', service: 'Cardiologie', room: 'RÉA-07', reason: 'insuffisance cardiaque', status: 'surveillance', kind: 'hospitalise', doctor: 'fontaine', admitted: '2026-11-14', admittedText: '14 nov.',
    vitals: { hr: 96, spo2: 93, sys: 138, dia: 86, rr: 22, temp: 37.4 }, trend: [88, 90, 93, 91, 95, 98, 96, 94, 97, 99, 97, 96],
    timeline: [
      { date: '14 nov.', time: '22:05', label: 'Admission', detail: 'Urgences · dyspnée aiguë' },
      { date: '15 nov.', time: '01:30', label: 'Réanimation', detail: 'RÉA-07 · diurétiques IV' },
      { date: '16 nov.', time: '10:00', label: 'Échocardiographie', detail: 'FEVG 35 %' },
    ],
  },
  {
    id: 'mercier', name: 'Paul Mercier', age: 52, sex: 'H', departmentId: 'urgences', service: 'Urgences', room: 'RÉA-12', reason: 'choc septique', status: 'critique', kind: 'hospitalise', doctor: 'haddad', admitted: '2026-11-15', admittedText: '15 nov.',
    vitals: { hr: 118, spo2: 90, sys: 92, dia: 58, rr: 28, temp: 38.9 }, trend: [104, 108, 112, 110, 115, 119, 122, 120, 117, 119, 121, 118],
    timeline: [
      { date: '15 nov.', time: '18:20', label: 'Admission', detail: 'Urgences · fièvre, hypotension' },
      { date: '15 nov.', time: '19:05', label: 'Déchocage', detail: 'Remplissage, antibiothérapie' },
      { date: '15 nov.', time: '21:40', label: 'Réanimation', detail: 'RÉA-12 · noradrénaline' },
    ],
  },
  {
    id: 'martin', name: 'Sophie Martin', age: 38, sex: 'F', departmentId: 'neurologie', service: 'Neurologie', room: '412', reason: 'migraine compliquée', status: 'stable', kind: 'hospitalise', doctor: 'benali', admitted: '2026-11-15', admittedText: '15 nov.',
    vitals: { hr: 68, spo2: 99, sys: 118, dia: 74, rr: 14, temp: 36.6 }, trend: [76, 74, 73, 71, 72, 70, 69, 70, 68, 67, 68, 68],
    timeline: [
      { date: '15 nov.', time: '11:10', label: 'Admission', detail: 'Neurologie · céphalées, aura' },
      { date: '15 nov.', time: '13:00', label: 'IRM cérébrale', detail: 'Sans anomalie' },
    ],
  },
  {
    id: 'bernard', name: 'Lucas Bernard', age: 9, sex: 'H', departmentId: 'pediatrie', service: 'Pédiatrie', room: '207', reason: 'appendicectomie', status: 'sortie', kind: 'hospitalise', dischargeToday: true, doctor: 'girard', admitted: '2026-11-14', admittedText: '14 nov.',
    vitals: { hr: 88, spo2: 99, sys: 104, dia: 66, rr: 18, temp: 36.9 }, trend: [102, 99, 97, 96, 94, 93, 92, 91, 90, 89, 88, 88],
    timeline: [
      { date: '14 nov.', time: '09:30', label: 'Admission', detail: 'Pédiatrie · douleur abdominale' },
      { date: '14 nov.', time: '12:15', label: 'Bloc', detail: 'Appendicectomie cœlioscopique' },
      { date: '16 nov.', time: '18:00', label: 'Sortie', detail: 'Retour à domicile', upcoming: true },
    ],
  },
  {
    id: 'roux', name: 'Chantal Roux', age: 67, sex: 'F', departmentId: 'orthopedie', service: 'Orthopédie', room: '518', reason: 'prothèse de hanche', status: 'stable', kind: 'hospitalise', doctor: 'lambert', admitted: '2026-11-13', admittedText: '13 nov.',
    vitals: { hr: 74, spo2: 97, sys: 132, dia: 80, rr: 15, temp: 37.0 }, trend: [80, 79, 78, 77, 77, 76, 75, 75, 74, 75, 74, 74],
    timeline: [
      { date: '13 nov.', time: '07:15', label: 'Admission', detail: 'Orthopédie · coxarthrose' },
      { date: '13 nov.', time: '10:00', label: 'Bloc', detail: 'Prothèse totale de hanche' },
      { date: '14 nov.', time: '09:00', label: 'Rééducation', detail: 'Premier lever' },
    ],
  },
  {
    id: 'belkacem', name: 'Ahmed Belkacem', age: 45, sex: 'H', departmentId: 'urgences', service: 'Urgences', room: 'Box 3', reason: 'traumatisme', status: 'surveillance', kind: 'hospitalise', doctor: 'haddad', admitted: '2026-11-16', admittedText: '16 nov.',
    vitals: { hr: 92, spo2: 96, sys: 128, dia: 82, rr: 19, temp: 37.1 }, trend: [104, 101, 99, 97, 96, 95, 94, 93, 94, 93, 92, 92],
    timeline: [
      { date: '16 nov.', time: '15:50', label: 'Admission', detail: 'Urgences · chute d’échafaudage' },
      { date: '16 nov.', time: '16:30', label: 'Scanner', detail: 'Fracture de côtes, sans complication' },
    ],
  },
  {
    id: 'petit', name: 'Nathalie Petit', age: 58, sex: 'F', departmentId: 'oncologie', service: 'Oncologie', room: 'HDJ 6', reason: 'chimiothérapie', status: 'ambulatoire', kind: 'ambulatoire', doctor: 'marchand', admitted: '2026-11-16', admittedText: '16 nov.',
    vitals: { hr: 78, spo2: 98, sys: 116, dia: 72, rr: 15, temp: 36.7 }, trend: [80, 79, 81, 80, 79, 78, 79, 78, 77, 78, 78, 78],
    timeline: [
      { date: '16 nov.', time: '08:30', label: 'Admission', detail: 'Hôpital de jour · cure 4 sur 6' },
      { date: '16 nov.', time: '09:15', label: 'Perfusion', detail: 'Chimiothérapie en cours' },
      { date: '16 nov.', time: '17:00', label: 'Sortie', detail: 'Retour à domicile', upcoming: true },
    ],
  },
  {
    id: 'faure', name: 'Hélène Faure', age: 82, sex: 'F', departmentId: 'neurologie', service: 'Neurologie', room: '409', reason: 'AVC ischémique', status: 'surveillance', kind: 'hospitalise', doctor: 'benali', admitted: '2026-11-11', admittedText: '11 nov.',
    vitals: { hr: 82, spo2: 95, sys: 146, dia: 88, rr: 17, temp: 36.9 }, trend: [86, 85, 87, 84, 83, 85, 84, 82, 83, 82, 81, 82],
    timeline: [
      { date: '11 nov.', time: '06:45', label: 'Admission', detail: 'Urgences · alerte thrombolyse' },
      { date: '11 nov.', time: '07:20', label: 'UNV', detail: 'Thrombolyse' },
      { date: '13 nov.', time: '10:00', label: 'Neurologie', detail: 'Chambre 409 · rééducation' },
    ],
  },
  {
    id: 'moreau', name: 'Yanis Moreau', age: 27, sex: 'H', departmentId: 'orthopedie', service: 'Orthopédie', room: '521', reason: 'fracture du tibia', status: 'sortie', kind: 'hospitalise', dischargeToday: true, doctor: 'lambert', admitted: '2026-11-12', admittedText: '12 nov.',
    vitals: { hr: 70, spo2: 99, sys: 124, dia: 76, rr: 14, temp: 36.7 }, trend: [82, 80, 78, 77, 75, 74, 73, 72, 71, 71, 70, 70],
    timeline: [
      { date: '12 nov.', time: '20:10', label: 'Admission', detail: 'Urgences · accident de vélo' },
      { date: '13 nov.', time: '08:30', label: 'Bloc', detail: 'Enclouage du tibia' },
      { date: '16 nov.', time: '18:30', label: 'Sortie', detail: 'Avec béquilles', upcoming: true },
    ],
  },
].map((p) => ({
  ...p,
  initials: (p.name.split(' ')[0][0] + p.name.split(' ').slice(-1)[0][0]).toUpperCase(),
  subtitle: `${unit(p.age, 'ans')} · ${p.sex}`, // '64 ans · H'
  nibp: `${p.vitals.sys}/${p.vitals.dia}`,
  doctorProvider: providerById(p.doctor),
}));

export const patientById = (id) => PATIENTS.find((p) => p.id === id);

/** « 3 860 patients actifs · 149 hospitalisés · 38 sorties prévues aujourd’hui » (149 = the beds
 * occupied on Services, out of 190) */
export const PATIENT_TOTALS = { active: 3860, hospitalised: 149, dischargesToday: 38 };

/** Filter of the patients page. */
export const PATIENT_FILTERS = [
  { id: 'all', label: 'Tous' },
  { id: 'hospitalise', label: 'Hospitalisés' },
  { id: 'ambulatoire', label: 'Ambulatoire' },
  { id: 'sortie', label: 'Sortie prévue' },
];

/* ---------------------------------------------------------------------------------------------- */
/* Patient monitor (dashboard)                                                                    */
/* ---------------------------------------------------------------------------------------------- */

/**
 * The three monitored beds. vitals drift around these values; wave: hints for the ECG / pleth
 * drawing (bpm drives the ECG speed, `irregular` adds jitter, `amp` the pleth amplitude).
 * subtitle: « 64 ans · H · post-op · pontage coronarien ».
 */
export const MONITOR = [
  { bed: 'RÉA-04', patient: 'duval', status: 'stable', wave: { amp: 1, irregular: 0 } },
  { bed: 'RÉA-07', patient: 'lefevre', status: 'surveillance', wave: { amp: 0.8, irregular: 0.12 } },
  { bed: 'RÉA-12', patient: 'mercier', status: 'critique', wave: { amp: 0.6, irregular: 0.2 } },
].map((m) => {
  const p = patientById(m.patient);
  return {
    ...m,
    name: p.name,
    initials: p.initials,
    subtitle: `${unit(p.age, 'ans')} · ${p.sex} · ${p.reason}`,
    statusLabel: PATIENT_STATUS[m.status].label,
    tone: PATIENT_STATUS[m.status].tone,
    pill: PATIENT_STATUS[m.status].pill,
    vitals: { ...p.vitals, nibp: p.nibp },
    referent: p.doctor, // « Médecin référent · Dr Léa Fontaine » (the patient's own doctor)
    referentText: providerById(p.doctor).name,
  };
});

/* ---------------------------------------------------------------------------------------------- */
/* Dashboard: stat cards per period, operational chart, patient flow                              */
/* ---------------------------------------------------------------------------------------------- */

/** « Bonsoir, voici votre hôpital aujourd’hui » chip: « 3 interventions en cours ». */
export const SURGERIES_IN_PROGRESS = 3;

export const PERIODS = [
  { id: 'jour', label: 'Aujourd’hui' },
  { id: 'semaine', label: 'Cette semaine' },
  { id: 'mois', label: 'Ce mois-ci' },
  { id: 'trimestre', label: 'Ce trimestre' },
];
export const DEFAULT_PERIOD = 'mois';

// Barcode bars of « Alertes critiques »: [up, down] heights 0..1, the right third taller.
const bars26 = (seed, lift) => Array.from({ length: 26 }, (_, i) => {
  const deep = i >= 17;
  const w = Math.sin(i * 1.7 + seed) * 0.5 + 0.5;
  const v = deep ? 0.55 + 0.45 * (Math.sin(i * 2.3 + seed * 2) * 0.5 + 0.5) * lift : 0.22 + 0.36 * w;
  return [Math.round(v * 100) / 100, Math.round(v * (0.7 + 0.25 * Math.cos(i * 1.3 + seed)) * 100) / 100];
});

/**
 * The three stat cards, per period (the « Ce mois-ci » dropdown re-rolls the numbers and morphs the
 * charts). Each: value (number), text (formatted for the odometer), delta (percent, positive = up),
 * compare (end of the footer), plus the mini-chart data (spark: 12 values, bars: 7, barcode: 26).
 */
export const STATS = {
  jour: {
    rendezVous: { value: 124, delta: 8, compare: 'par rapport à hier', spark: [6, 9, 8, 12, 10, 14, 13, 11, 15, 13, 16, 18] },
    patients: { value: 612, delta: 3, compare: 'par rapport à hier', bars: [38, 64, 52, 71, 44, 80, 92] },
    alertes: { value: 6, actionPct: 17, barcode: bars26(0.4, 0.8) },
  },
  semaine: {
    rendezVous: { value: 667, delta: 11, compare: 'vs la semaine dernière', spark: [52, 61, 58, 70, 66, 64, 72, 69, 78, 74, 81, 86] },
    patients: { value: 1480, delta: 6, compare: 'vs la semaine dernière', bars: [44, 58, 63, 55, 49, 76, 88] },
    alertes: { value: 17, actionPct: 12, barcode: bars26(1.3, 0.9) },
  },
  mois: {
    rendezVous: { value: 1240, delta: 18, compare: 'sur les 30 derniers jours', spark: [41, 47, 44, 52, 49, 46, 53, 50, 57, 54, 60, 66] },
    patients: { value: 3860, delta: 12, compare: 'sur les 30 derniers jours', bars: [26, 58, 74, 56, 30, 78, 100] },
    alertes: { value: 42, actionPct: 5, barcode: bars26(2.2, 1) },
  },
  trimestre: {
    rendezVous: { value: 3590, delta: 9, compare: 'sur le dernier trimestre', spark: [120, 132, 128, 141, 137, 150, 144, 156, 149, 162, 158, 171] },
    patients: { value: 9420, delta: 7, compare: 'sur le dernier trimestre', bars: [62, 70, 66, 81, 74, 88, 96] },
    alertes: { value: 118, actionPct: 4, barcode: bars26(3.1, 0.95) },
  },
};
for (const p of Object.values(STATS)) {
  p.rendezVous.text = int(p.rendezVous.value);
  p.patients.text = int(p.patients.value);
  p.alertes.text = int(p.alertes.value);
  p.rendezVous.deltaText = pct(p.rendezVous.delta);
  p.patients.deltaText = pct(p.patients.delta);
  p.alertes.actionText = pct(p.alertes.actionPct);
}

/**
 * « Activité opérationnelle » line chart (y axis 100–400). The Mensuel | Hebdo toggle morphs the
 * lines (same number of points). Series: Admissions (deep line), Sorties (indigo line), Prévision
 * (soft lavender area behind: the forecast admissions, exceeded in the summer months; the key stays
 * `capacite`).
 */
export const OPERATIONS = {
  mensuel: {
    labels: MONTHS.slice(0, 8), // janv. → août
    admissions: [208, 252, 224, 268, 318, 296, 342, 326],
    sorties: [112, 156, 168, 126, 262, 238, 286, 274],
    capacite: [236, 262, 250, 284, 300, 290, 314, 304],
  },
  hebdo: {
    labels: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'],
    admissions: [296, 268, 322, 284, 338, 306, 356, 332],
    sorties: [214, 238, 226, 262, 244, 282, 258, 296],
    capacite: [302, 296, 318, 312, 330, 322, 342, 336],
  },
};
export const OPERATIONS_SERIES = { admissions: 'Admissions', sorties: 'Sorties', capacite: 'Prévision' };

/** « Flux de patients » radial gauge: 860 passages today (every arrival: urgences, consultations,
 * hôpital de jour; not the monthly « admissions » of the chart beside it), 72 % of the daily
 * capacity, ↗ 6 % vs hier. */
export const FLUX = { value: 860, text: int(860), ratio: 0.72, label: 'passages aujourd’hui', delta: 6, deltaText: pct(6), compare: 'vs hier' };

/* ---------------------------------------------------------------------------------------------- */
/* Rapports                                                                                       */
/* ---------------------------------------------------------------------------------------------- */

export const REPORT_PERIOD = { label: 'Novembre 2026', consolidatedAt: '17:40' }; // « Novembre 2026 · données consolidées à 17:40 »

/** KPI cards: display = odometer text; delta = text after the arrow; trend 'up' | 'down'; good: is the trend good news. */
export const REPORT_KPIS = [
  { id: 'recettes', label: 'Recettes du mois', value: 2480000, display: eur(2480000), delta: pct(6.2, 1), trend: 'up', good: true, compare: 'vs octobre', icon: 'Wallet' },
  { id: 'sejour', label: 'Durée moyenne de séjour', value: 4.2, display: unit(4.2, 'jours'), delta: unit(0.3, 'jour'), trend: 'down', good: true, compare: 'vs octobre', icon: 'BedDouble' },
  { id: 'rehospitalisation', label: 'Taux de réhospitalisation', value: 7.8, display: pct(7.8, 1), delta: unit(1.1, 'pt'), trend: 'down', good: true, compare: 'sur un an', icon: 'RotateCcw' },
  { id: 'satisfaction', label: 'Satisfaction des patients', value: 92, display: pct(92), delta: unit(3, 'pts'), trend: 'up', good: true, compare: 'sur un an', icon: 'Smile' },
];

/** « Recettes et dépenses »: 12 months, déc. 2025 → nov. 2026 (euros). Segmented 3 / 6 / 12 mois = window. */
export const FINANCE = {
  labels: [...MONTHS.slice(11), ...MONTHS.slice(0, 11)], // déc., janv., …, nov.
  years: [2025, ...Array(11).fill(2026)],
  recettes: [2210000, 2150000, 2090000, 2240000, 2190000, 2280000, 2310000, 2120000, 2050000, 2260000, 2335000, 2480000],
  depenses: [1980000, 2010000, 1950000, 2040000, 2060000, 2010000, 2120000, 2080000, 1990000, 2070000, 2110000, 2160000],
  windows: [
    { id: 3, label: '3 mois' },
    { id: 6, label: '6 mois' },
    { id: 12, label: '12 mois' },
  ],
};

/** « Admissions par service » (November so far). */
export const ADMISSIONS_BY_SERVICE = [
  { id: 'urgences', label: 'Urgences', value: 412 },
  { id: 'cardiologie', label: 'Cardiologie', value: 286 },
  { id: 'pediatrie', label: 'Pédiatrie', value: 198 },
  { id: 'neurologie', label: 'Neurologie', value: 174 },
  { id: 'orthopedie', label: 'Orthopédie', value: 152 },
  { id: 'oncologie', label: 'Oncologie', value: 128 },
];

/** « Occupation des lits »: 7 days × 12 two-hour slots, occupancy in percent (deterministic). */
export const BED_HEATMAP = (() => {
  const days = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const slots = Array.from({ length: 12 }, (_, i) => `${i * 2}${NBSP}h`);
  const hourShape = [70, 66, 64, 68, 79, 88, 92, 94, 91, 86, 80, 74];
  const dayShift = [2, 4, 5, 3, 1, -6, -9];
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 6;
  const values = days.map((_, d) => hourShape.map((v) => Math.round(Math.min(99, Math.max(52, v + dayShift[d] + rnd())))));
  return { days, slots, values, min: 50, max: 100 };
})();

/** « Motifs de réhospitalisation » (percent, sums to 100). */
export const READMISSION_CAUSES = [
  { id: 'postop', label: 'Complications post-opératoires', value: 31, color: 'chart-1' },
  { id: 'cardio', label: 'Insuffisance cardiaque', value: 24, color: 'chart-2' },
  { id: 'infections', label: 'Infections nosocomiales', value: 19, color: 'chart-3' },
  { id: 'observance', label: 'Mauvaise observance', value: 15, color: 'rose' },
  { id: 'autres', label: 'Autres causes', value: 11, color: 'grey' },
];

/** « Rapports récents » (download -> toast). */
export const RECENT_REPORTS = [
  { id: 'bilan-novembre', title: 'Bilan mensuel · novembre 2026', meta: 'PDF · 2,4 Mo', date: 'aujourd’hui · 16:40', icon: 'FileText' },
  { id: 'urgences-s46', title: 'Activité des urgences · semaine 46', meta: 'XLSX · 860 Ko', date: '15 nov.', icon: 'FileSpreadsheet' },
  { id: 'qualite-t3', title: 'Qualité et sécurité des soins · 3ᵉ trimestre', meta: 'PDF · 3,1 Mo', date: '10 nov.', icon: 'FileText' },
  { id: 'lits-octobre', title: 'Occupation des lits · octobre 2026', meta: 'PDF · 1,8 Mo', date: '3 nov.', icon: 'FileText' },
];

/* ---------------------------------------------------------------------------------------------- */
/* Rendez-vous                                                                                    */
/* ---------------------------------------------------------------------------------------------- */

/**
 * « Agenda du jour »: 124 appointments today, 12 to confirm. The timeline shows 08:00–18:00 in four
 * columns; appointments: { id, col, start, end, type, patient, doctor?, tone } -> block text
 * « 09:30 · Consultation · M. Robert ».
 */
export const AGENDA = {
  total: 124,
  toConfirm: 12,
  from: '08:00',
  to: '18:00',
  columns: [
    { id: 'consultations', label: 'Consultations' },
    { id: 'imagerie', label: 'Imagerie' },
    { id: 'bloc2', label: 'Bloc 2' },
    { id: 'pediatrie', label: 'Pédiatrie' },
  ],
  appointments: [
    { id: 'a01', col: 'consultations', start: '08:30', end: '09:00', type: 'Consultation', patient: 'M. Robert', doctor: 'fontaine', tone: 'accent' },
    { id: 'a02', col: 'consultations', start: '09:30', end: '10:00', type: 'Suivi post-op', patient: 'M. Chevalier', doctor: 'fontaine', tone: 'accent' },
    { id: 'a03', col: 'consultations', start: '10:30', end: '11:00', type: 'Consultation', patient: 'Mme Lemoine', doctor: 'benali', tone: 'accent' },
    { id: 'a04', col: 'consultations', start: '11:30', end: '12:15', type: 'Bilan neurologique', patient: 'Mme Gauthier', doctor: 'benali', tone: 'rose' },
    { id: 'a05', col: 'consultations', start: '14:00', end: '14:30', type: 'Consultation', patient: 'M. Renaud', doctor: 'fontaine', tone: 'accent' },
    { id: 'a06', col: 'consultations', start: '15:15', end: '15:45', type: 'Téléconsultation', patient: 'Mme Colin', doctor: 'benali', tone: 'ok' },
    { id: 'a07', col: 'consultations', start: '16:30', end: '17:00', type: 'Consultation', patient: 'M. Vidal', doctor: 'fontaine', tone: 'accent' },
    { id: 'a08', col: 'consultations', start: '17:30', end: '18:00', type: 'Suivi', patient: 'Mme Caron', doctor: 'benali', tone: 'accent' },
    { id: 'a09', col: 'imagerie', start: '08:00', end: '08:45', type: 'IRM cérébrale', patient: 'Mme Fabre', tone: 'warn' },
    { id: 'a10', col: 'imagerie', start: '09:15', end: '09:45', type: 'Scanner thoracique', patient: 'M. Brun', tone: 'warn' },
    { id: 'a11', col: 'imagerie', start: '10:30', end: '11:00', type: 'Échographie', patient: 'Mme Blanc', tone: 'warn' },
    { id: 'a12', col: 'imagerie', start: '13:30', end: '14:15', type: 'IRM du genou', patient: 'M. Guérin', tone: 'warn' },
    { id: 'a13', col: 'imagerie', start: '15:00', end: '15:30', type: 'Radiographie', patient: 'Mme Muller', tone: 'warn' },
    { id: 'a14', col: 'imagerie', start: '16:45', end: '17:30', type: 'Scanner abdominal', patient: 'M. Henry', tone: 'warn' },
    { id: 'a15', col: 'bloc2', start: '08:00', end: '10:15', type: 'Arthroscopie du genou', patient: 'M. Roussel', tone: 'danger' },
    { id: 'a16', col: 'bloc2', start: '10:45', end: '12:30', type: 'Pose de stent', patient: 'M. Nicolas', doctor: 'fontaine', tone: 'danger' },
    { id: 'a17', col: 'bloc2', start: '14:00', end: '16:00', type: 'Ostéosynthèse', patient: 'Mme Morin', tone: 'danger' },
    { id: 'a18', col: 'bloc2', start: '16:30', end: '17:45', type: 'Ablation de matériel', patient: 'M. Mathieu', tone: 'danger' },
    { id: 'a19', col: 'pediatrie', start: '08:45', end: '09:15', type: 'Vaccination', patient: 'Jade, 6 ans', doctor: 'girard', tone: 'ok' },
    { id: 'a20', col: 'pediatrie', start: '10:00', end: '10:30', type: 'Suivi asthme', patient: 'Tom, 9 ans', doctor: 'girard', tone: 'ok' },
    { id: 'a21', col: 'pediatrie', start: '14:30', end: '15:00', type: 'Bilan de croissance', patient: 'Lina, 11 ans', doctor: 'girard', tone: 'ok' },
    { id: 'a22', col: 'pediatrie', start: '16:00', end: '16:30', type: 'Consultation', patient: 'Noah, 3 ans', doctor: 'girard', tone: 'ok' },
  ].map((a) => ({ ...a, text: `${a.start} · ${a.type} · ${a.patient}` })),
  // « À confirmer » (12): confirming one slides the row out and the counts go 12 -> 11.
  pending: [
    { id: 'c01', when: 'Demain · 08:30', type: 'Échographie cardiaque', patient: 'Mme Garnier', service: 'Imagerie' },
    { id: 'c02', when: 'Demain · 09:15', type: 'Consultation de suivi', patient: 'M. Lacroix', service: 'Cardiologie' },
    { id: 'c03', when: 'Demain · 10:00', type: 'IRM lombaire', patient: 'Mme Dumont', service: 'Imagerie' },
    { id: 'c04', when: 'Demain · 11:30', type: 'Bilan pré-opératoire', patient: 'M. Bonnet', service: 'Orthopédie' },
    { id: 'c05', when: 'Demain · 14:00', type: 'Consultation', patient: 'Mme Lefort', service: 'Neurologie' },
    { id: 'c06', when: 'Demain · 15:45', type: 'Vaccination', patient: 'Léna, 7 ans', service: 'Pédiatrie' },
    { id: 'c07', when: 'mer. 18 nov. · 08:45', type: 'Scanner thoracique', patient: 'M. Clément', service: 'Imagerie' },
    { id: 'c08', when: 'mer. 18 nov. · 10:30', type: 'Séance de chimiothérapie', patient: 'Mme Dupuis', service: 'Oncologie' },
    { id: 'c09', when: 'mer. 18 nov. · 13:15', type: 'Consultation', patient: 'M. Boyer', service: 'Cardiologie' },
    { id: 'c10', when: 'jeu. 19 nov. · 09:00', type: 'Échographie', patient: 'Mme Lucas', service: 'Imagerie' },
    { id: 'c11', when: 'jeu. 19 nov. · 11:00', type: 'Arthroscopie', patient: 'M. Perrot', service: 'Bloc 2' },
    { id: 'c12', when: 'ven. 20 nov. · 16:30', type: 'Téléconsultation', patient: 'Mme André', service: 'Neurologie' },
  ],
  // « Novembre 2026 » mini calendar: 1 Nov 2026 is a Sunday; today = 16 (Monday).
  calendar: { label: 'Novembre 2026', year: 2026, month: 10, days: 30, firstWeekday: 7, today: 16, busy: [3, 5, 6, 9, 12, 13, 16, 17, 18, 19, 20, 23, 25, 26, 27, 30], weekdays: ['L', 'M', 'M', 'J', 'V', 'S', 'D'] },
};

/* ---------------------------------------------------------------------------------------------- */
/* Notifications, settings                                                                        */
/* ---------------------------------------------------------------------------------------------- */

/** Bell panel (3 unread): minutes = how long ago. */
export const NOTIFICATIONS = [
  { id: 'n1', icon: 'HeartPulse', tone: 'danger', text: 'FC à 118 en RÉA-12', minutes: 2 },
  { id: 'n2', icon: 'Users', tone: 'ok', text: 'Relève de 19:00 confirmée', minutes: 25 },
  { id: 'n3', icon: 'FileText', tone: 'accent', text: 'Rapport de novembre disponible', minutes: 60 },
];

/** « Réglages » toggles. */
export const NOTIFICATION_SETTINGS = [
  { id: 'alertes', label: 'Alertes critiques', on: true },
  { id: 'resume', label: 'Résumé quotidien', on: true },
  { id: 'releves', label: 'Relèves de garde', on: true },
  { id: 'rapports', label: 'Nouveaux rapports', on: false },
];

export const ABOUT = 'Vigie est un concept fictif imaginé et codé par LTNS° pour la série « Les sites internet en 2026 ». Les patients, les soignants, l’hôpital et les chiffres sont inventés.';
