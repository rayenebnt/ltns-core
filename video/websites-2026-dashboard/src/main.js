// Vigie: a fictional hospital dashboard (concept by LTNS°, « Les sites internet en 2026 »).
import './style.css';
import { boot } from './shell/app.js';
import { createTour } from './shell/tour.js';

boot({ tour: (api) => createTour(api) });
