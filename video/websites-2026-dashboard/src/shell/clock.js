// The « now » of Vigie. The data describe one fictional day (TODAY in data/hospital.js: lun. 16 nov.
// 2026); the clock starts at its time (17:41) when the page loads, then runs at the real pace. The top
// bar, the greeting, the agenda's « maintenant » line... all read it, so the whole demo tells the same
// day. (For the real date instead: export const now = () => new Date();)
import { TODAY } from '../data/hospital.js';

const [HH, MM] = String((TODAY && TODAY.time) || '17:41').split(':').map(Number);
const START = TODAY ? new Date(TODAY.year, TODAY.month, TODAY.day, HH, MM, 0, 0).getTime() : Date.now();
const T0 = Date.now();

/** The fictional current time, as a Date (ctx.now() in the pages). */
export const now = () => new Date(START + (Date.now() - T0));
