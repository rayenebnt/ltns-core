// French formatting for every visible number, date and string of Vigie (fr-FR conventions).
//
//   int(1240)            -> '1 240'        (U+202F narrow no-break space as thousands separator)
//   dec(4.2)             -> '4,2'          dec(4.9, 2) -> '4,90'
//   pct(18)              -> '18 %'         pct(7.8, 1) -> '7,8 %'   pct(6.2, { digits: 1, sign: true }) -> '+6,2 %'
//   eur(2480000)         -> '2,48 M€'      eur(480000) -> '480 k€'  eur(1250) -> '1 250 €'
//   time(date)           -> '17:41'        dayDate(date) -> 'lun. 16 nov.'
//   fr("l'équipe : prête !") -> 'l’équipe : prête !' with U+202F before : ; ! ? and inside « »
//   unit(14, 'ans')      -> '14 ans'       duration(79) -> '1 h 19'
//
// Spaces: U+202F (narrow no-break) for thousands, before % € k€ M€ °C, before : ; ! ? and inside « »;
// U+00A0 (no-break) between a number and a word unit (« 14 ans », « 20 min », « 1 h 19 », « 4,2 jours »):
// Inter's U+202F is only .125em wide, too tight before a word.
// Values are numbers in their natural unit (pct takes 18 for 18 %, not 0.18).
export const NNBSP = ' '; // espace fine insécable: thousands, before % : ; ! ?, inside « »
export const NBSP = ' ';
export const MINUS = '−'; // typographic minus sign
export const NDASH = '–'; // ranges: 07:00–15:00

export const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const DAYS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.']; // Date#getDay() order
export const DAYS_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
const opts = (o, key) => (typeof o === 'number' ? { [key]: o } : o || {});

// Fixed-point with a decimal comma and grouped thousands; `sign: true` prefixes '+' to positive values.
function fixed(n, digits, sign) {
  const v = Number(n) || 0;
  const neg = v < 0 && Math.abs(v).toFixed(digits) !== (0).toFixed(digits);
  const [ip, dp] = Math.abs(v).toFixed(digits).split('.');
  const s = group(ip) + (dp ? ',' + dp : '');
  return (neg ? MINUS : sign && v > 0 ? '+' : '') + s;
}

/** Integer: int(1240) -> '1 240'; int(-3) -> '−3'; int(12, { sign: true }) -> '+12'. */
export function int(n, o) {
  return fixed(Math.round(Number(n) || 0), 0, opts(o).sign);
}

/** Decimal with a comma: dec(4.2) -> '4,2'; dec(4.9, 2) -> '4,90'; dec(0.3, { digits: 1, sign: true }) -> '+0,3'. */
export function dec(n, o = 1) {
  const { digits = 1, sign = false } = opts(o, 'digits');
  return fixed(n, digits, sign);
}

/** Percentage (n in percent): pct(18) -> '18 %'; pct(7.8, 1) -> '7,8 %'; pct(6.2, { digits: 1, sign: true }) -> '+6,2 %'. */
export function pct(n, o = 0) {
  const { digits = 0, sign = false } = opts(o, 'digits');
  return fixed(n, digits, sign) + NNBSP + '%';
}

/**
 * Euros. Compact by default: eur(2480000) -> '2,48 M€'; eur(480000) -> '480 k€'; eur(1250) -> '1 250 €'.
 * eur(n, { compact: false }) -> '2 480 000 €'; eur(n, { digits: 1 }) -> '2,5 M€'.
 */
export function eur(n, o) {
  const { compact = true, digits, sign = false } = opts(o, 'digits');
  const v = Number(n) || 0;
  const a = Math.abs(v);
  if (compact && a >= 1e6) return fixed(v / 1e6, digits ?? 2, sign) + NNBSP + 'M€';
  if (compact && a >= 1e4) return fixed(v / 1e3, digits ?? 0, sign) + NNBSP + 'k€';
  return fixed(v, digits ?? 0, sign) + NNBSP + '€';
}

const toDate = (d) => (d instanceof Date ? d : d == null ? new Date() : new Date(d));
const two = (n) => String(n).padStart(2, '0');

/** '17:41' (24 h, two-digit hours). Accepts a Date, a timestamp, minutes since midnight ({ minutes: 1061 }) or 'HH:MM'. */
export function time(d) {
  if (typeof d === 'string' && /^\d{1,2}:\d{2}$/.test(d)) return two(d.split(':')[0]) + ':' + d.split(':')[1];
  if (d && typeof d === 'object' && 'minutes' in d) {
    const m = ((Math.round(d.minutes) % 1440) + 1440) % 1440;
    return two(Math.floor(m / 60)) + ':' + two(m % 60);
  }
  const x = toDate(d);
  return two(x.getHours()) + ':' + two(x.getMinutes());
}

/** 'lun. 16 nov.' */
export function dayDate(d) {
  const x = toDate(d);
  return `${DAYS[x.getDay()]} ${x.getDate()} ${MONTHS[x.getMonth()]}`;
}

/** 'lundi 16 novembre 2026' */
export function longDate(d) {
  const x = toDate(d);
  return `${DAYS_LONG[x.getDay()]} ${x.getDate()} ${MONTHS_LONG[x.getMonth()]} ${x.getFullYear()}`;
}

/** 'novembre 2026' (capitalize: true -> 'Novembre 2026') */
export function monthYear(d, { capitalize = false } = {}) {
  const x = toDate(d);
  const s = `${MONTHS_LONG[x.getMonth()]} ${x.getFullYear()}`;
  return capitalize ? s[0].toUpperCase() + s.slice(1) : s;
}

/** Minutes since midnight of 'HH:MM' (or of a Date): toMinutes('07:30') -> 450. */
export function toMinutes(t) {
  if (typeof t === 'number') return t;
  if (typeof t === 'string') {
    const [h, m] = t.split(':').map(Number);
    return h * 60 + (m || 0);
  }
  const x = toDate(t);
  return x.getHours() * 60 + x.getMinutes() + x.getSeconds() / 60;
}

/** Time range with an en dash: range('07:00', '15:00') -> '07:00–15:00'. */
export function range(a, b) {
  return time(a) + NDASH + time(b);
}

/** A number and a word unit joined by U+00A0: unit(14, 'ans') -> '14 ans', unit(4.2, 'jours') -> '4,2 jours'. */
export function unit(n, u) {
  const v = typeof n === 'number' ? (Number.isInteger(n) ? int(n) : dec(n)) : String(n);
  return v + NBSP + u;
}

/** Duration in minutes: duration(79) -> '1 h 19'; duration(45) -> '45 min'; duration(120) -> '2 h' (U+00A0). */
export function duration(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return m + NBSP + 'min';
  const h = Math.floor(m / 60);
  const r = m % 60;
  return h + NBSP + 'h' + (r ? NBSP + two(r) : '');
}

/** 'il y a 2 min', 'il y a 1 h', 'il y a 3 j' from a number of minutes. */
export function ago(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 1) return 'à l’instant';
  if (m < 60) return 'il y a ' + m + NBSP + 'min';
  if (m < 1440) return 'il y a ' + Math.round(m / 60) + NBSP + 'h';
  return 'il y a ' + Math.round(m / 1440) + NBSP + 'j';
}

/** Initials of a name, ignoring titles: initialsOf('Dr Léa Fontaine') -> 'LF'. */
export function initialsOf(name) {
  const words = String(name).replace(/^(Dr|Pr|M\.|Mme)\s+/i, '').split(/[\s-]+/).filter(Boolean);
  const first = words[0] || '';
  const last = words.length > 1 ? words[words.length - 1] : '';
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

/**
 * French typography fixer for a visible string (idempotent):
 *  - ' -> ’ (apostrophe), ... -> …, "texte" -> « texte »
 *  - U+202F before ; ! ? (and before : when it introduces something, never inside 17:41)
 *  - U+202F inside « », before % and before units € k€ M€
 *  - ranges of times '07:00 - 15:00' -> '07:00–15:00', 'Dr.' -> 'Dr'
 */
export function fr(str) {
  let s = String(str);
  s = s.replace(/\.\.\./g, '…');
  s = s.replace(/'/g, '’');
  s = s.replace(/"([^"]*)"/g, '«$1»');
  s = s.replace(/«[\s  ]*/g, '«' + NNBSP).replace(/[\s  ]*»/g, NNBSP + '»');
  s = s.replace(/[   ]*([;!?]+)/g, (m, p, at) => (at === 0 ? p : NNBSP + p));
  s = s.replace(/[   ]*:(?=[\s  ]|$)/g, (m, at) => (at === 0 ? ':' : NNBSP + ':'));
  s = s.replace(/(\d)[   ]*%/g, '$1' + NNBSP + '%');
  s = s.replace(/(\d)[   ]*([kM]?€)/g, '$1' + NNBSP + '$2');
  s = s.replace(/(\b\d{1,2}:\d{2})[   ]*[-–][   ]*(\d{1,2}:\d{2}\b)/g, '$1' + NDASH + '$2');
  s = s.replace(/\bDr\.(?=\s)/g, 'Dr');
  return s;
}
