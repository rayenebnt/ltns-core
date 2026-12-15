// The page modules, by id (the order of the sidebar lives in shell/nav.js).
// ONLY=<id> builds (build.mjs) replace every other import below with ./_stub.js.
import dashboard from './dashboard.js';
import rendezVous from './rendez-vous.js';
import patients from './patients.js';
import equipe from './equipe.js';
import services from './services.js';
import rapports from './rapports.js';
import reglages from './reglages.js';

export const PAGES = {
  dashboard,
  'rendez-vous': rendezVous,
  patients,
  equipe,
  services,
  rapports,
  reglages,
};
