// Avatars of Vigie's fictional people (illustrations « Notionists » by Zoish, CC0, generated at build
// time into avatars.gen.js by tools/avatars.mjs) and initials circles for patients.
//
//   avatar('fontaine', { size: 2.5 })                         // plain circle
//   avatar('fontaine', { size: 4.4, status: 'bloc' })         // + status ring arc + status dot (data-play)
//   avatar('haddad', { size: 2.4, status: 'ok', ring: false })// dot only
//   initials('Marc Duval', { size: 2.25, tone: 'accent' })    // « MD » in a soft circle
//
// Each avatar is an <img> with a data: URI, so several avatars on one page never share ids.
import './avatars.css';
import AVATARS from './avatars.gen.js';

/** Ids that have an illustration: ines, rousseau, lambert, fontaine, benali, girard, haddad, marchand, ouali, perrin, aubert. */
export const AVATAR_IDS = Object.keys(AVATARS);

// status key (or tone) -> theme colour
const TONE = {
  ok: 'var(--ok, #1DB56B)',
  accent: 'var(--accent, #3442E0)',
  warn: 'var(--warn, #F0A020)',
  danger: 'var(--danger, #E5484D)',
  rose: 'var(--rose, #E2477F)',
  grey: 'var(--grey, #A3A8C3)',
};
const STATUS_TONE = { disponible: 'ok', bloc: 'accent', pause: 'warn', conge: 'rose', absent: 'grey', critique: 'danger' };

/** CSS colour of a status key ('disponible', 'bloc', 'pause', 'conge', 'absent') or a tone ('ok', 'warn'…). */
export function statusColor(status) {
  if (!status) return null;
  return TONE[STATUS_TONE[status] || status] || status;
}

const uris = new Map();
function uri(id) {
  if (!uris.has(id)) {
    const svg = AVATARS[id];
    uris.set(id, svg ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : '');
  }
  return uris.get(id);
}

const NS = 'http://www.w3.org/2000/svg';

/**
 * avatar(id, { size = 2.5 (rem), status, ring = !!status, dot = !!status, alt })
 * status: 'disponible' | 'bloc' | 'pause' | 'conge' | 'absent' | a tone ('ok', 'accent', 'warn', 'rose', 'grey',
 * 'danger') | any CSS colour. With a ring the element has data-play: play() sweeps the ring and pops the dot.
 * el.setStatus(status, { instant }) recolours ring and dot (with a small pop once the avatar is visible).
 */
export function avatar(id, { size = 2.5, status = null, ring = !!status, dot = !!status, alt = '' } = {}) {
  const el = document.createElement('span');
  el.className = 'av' + (ring ? ' has-ring' : '');
  el.style.setProperty('--av-size', size + 'rem');
  el.dataset.avatar = id;
  const img = document.createElement('img');
  img.className = 'av-img';
  img.alt = alt;
  img.decoding = 'async';
  img.draggable = false;
  img.src = uri(id);
  el.append(img);
  let arc = null;
  let dotEl = null;
  if (ring) {
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'av-ring');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.setAttribute('aria-hidden', 'true');
    // arc from just after the dot (bottom-right, 135°) all the way round to just before it
    arc = document.createElementNS(NS, 'path');
    const r = 48;
    const a0 = (160 * Math.PI) / 180;
    const a1 = (470 * Math.PI) / 180;
    const P = (a) => `${(50 + r * Math.sin(a)).toFixed(2)},${(50 - r * Math.cos(a)).toFixed(2)}`;
    arc.setAttribute('d', `M${P(a0)}A${r},${r} 0 1 1 ${P(a1)}`);
    arc.setAttribute('pathLength', '1');
    svg.append(arc);
    el.append(svg);
  }
  if (dot) {
    dotEl = document.createElement('span');
    dotEl.className = 'av-dot';
    el.append(dotEl);
  }
  // A new status recolours at once; once the avatar is visible the dot pops and the ring flashes
  // (transform / opacity only), so the change catches the eye without animating a colour.
  let current = null;
  el.setStatus = (st, { instant = false } = {}) => {
    const c = statusColor(st);
    if (!c) return el;
    const changed = current !== null && c !== current;
    current = c;
    el.style.setProperty('--av-status', c);
    if (changed && !instant && el.isConnected && !el.classList.contains('is-zero')) {
      const o = { easing: 'cubic-bezier(.22, 1, .36, 1)' };
      if (dotEl) dotEl.animate([{ transform: 'scale(.35)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], { ...o, duration: 480 });
      if (arc) arc.animate([{ opacity: 0.2 }, { opacity: 1 }], { ...o, duration: 520 });
    }
    return el;
  };
  el.setStatus(status);

  if (ring) {
    el.setAttribute('data-play', '');
    el.classList.add('is-zero');
    let anims = [];
    let played = false;
    el.play = ({ delay = 0, instant = false } = {}) => {
      if (played) return el;
      played = true;
      el.classList.remove('is-zero');
      if (instant) return el;
      const o = { delay, fill: 'backwards', easing: 'cubic-bezier(.22, 1, .36, 1)' };
      anims.push(arc.animate([{ strokeDashoffset: 1, opacity: 0 }, { strokeDashoffset: 0.99, opacity: 1, offset: 0.02 }, { strokeDashoffset: 0, opacity: 1 }], { ...o, duration: 1000 }));
      if (dotEl) anims.push(dotEl.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.3)', offset: 0.6 }, { transform: 'scale(1)' }], { ...o, duration: 460, delay: delay + 700 }));
      return el;
    };
    el.reset = () => {
      anims.forEach((a) => a.cancel());
      anims = [];
      played = false;
      el.classList.add('is-zero');
      return el;
    };
  }
  return el;
}

const TONES = ['accent', 'rose', 'ok', 'warn', 'grey'];

/**
 * initials('Marc Duval', { size = 2.25 (rem), tone }) -> « MD » in a soft circle.
 * tone: 'accent' | 'ok' | 'warn' | 'danger' | 'rose' | 'grey' | 'glass' (on the navy monitor card);
 * default: picked from the name (stable).
 */
export function initials(name, { size = 2.25, tone } = {}) {
  const words = String(name).replace(/^(Dr|Pr|M\.|Mme)\s+/i, '').split(/[\s-]+/).filter(Boolean);
  const text = ((words[0] || '').charAt(0) + (words.length > 1 ? words[words.length - 1].charAt(0) : '')).toUpperCase();
  let hsh = 0;
  for (const ch of String(name)) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
  const t = tone || TONES[hsh % TONES.length];
  const el = document.createElement('span');
  el.className = `av-ini av-ini--${t}`;
  el.style.setProperty('--av-size', size + 'rem');
  el.textContent = text;
  el.setAttribute('aria-hidden', 'true');
  return el;
}
