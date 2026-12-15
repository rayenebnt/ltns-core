// Odometer: every digit of a formatted string rolls like a slot machine (SPEC §6).
//
//   const n = odometer('1 240');      // zero state at once: « 0 000 » (separators and units stay still)
//   card.append(n);
//   n.play({ delay: 120 });           // rolls to « 1 240 »: 1–2 extra turns, motion blur, small settle
//   n.set('3 860');                   // rolls from the current value to a new one (period change)
//   n.set('73', { turns: 0 });        // minimal roll: only the digits that change move (live vitals)
//   n.play({ instant: true });        // jump to the final state
//   n.reset();                        // back to the zero state (replays)
//
// Works with any formatted string: « 1 240 », « 2,48 M€ », « 121/78 », « 20 min », « 4,90 », « 7,8 % ».
// Font, size, weight and colour are inherited from the parent; digits are tabular.
import './odometer.css';

const NNBSP = '\u202F';
const isDigit = (c) => c >= '0' && c <= '9';
const numeric = (s) => parseFloat(String(s).replace(/[^\d,.]/g, '').replace(',', '.')) || 0;

const DEFAULTS = {
  duration: 700, // ms for the first (leftmost) digit (the reference rolls in about 0.5–0.7 s)
  stagger: 40, // each next digit lands this much later (left to right)
  turns: null, // extra full turns per digit: number | array (left to right) | null = 2 for the leftmost, 1 for the others
  blur: 0.028, // motion blur while spinning, in em (≈ 1px at 2.4rem)
  zero: true, // start in the zero state (false: show the value at once, no data-play)
  className: '',
};

export function odometer(text, options = {}) {
  const o = { ...DEFAULTS, ...options };
  const el = document.createElement('span');
  el.className = 'odo' + (o.className ? ' ' + o.className : '');
  const sr = document.createElement('span');
  sr.className = 'odo-sr';
  const vis = document.createElement('span');
  vis.className = 'odo-vis';
  vis.setAttribute('aria-hidden', 'true');
  el.append(sr, vis);

  let target = String(text);
  let slots = [];
  let state = o.zero ? 'zero' : 'done'; // 'zero' | 'playing' | 'done'
  let pending = 0;

  // Static text between digits. Each U+202F (thousands, before % € M€) gets its own span that
  // escapes the negative tracking of big numbers, so « 2,48 M€ » keeps a visible fine space.
  function addText(buf) {
    buf.split(NNBSP).forEach((part, i) => {
      if (i) {
        const sp = document.createElement('span');
        sp.className = 'odo-sep';
        sp.textContent = NNBSP;
        vis.append(sp);
      }
      if (part) vis.append(part);
    });
  }

  // (Re)builds the digit windows for `str`; each window shows `prev` (right-aligned) or 0.
  function build(str, prev) {
    vis.textContent = '';
    slots = [];
    const count = [...str].filter(isDigit).length;
    let di = 0;
    let buf = '';
    for (const ch of str) {
      if (!isDigit(ch)) {
        buf += ch;
        continue;
      }
      if (buf) addText(buf), (buf = '');
      const d = document.createElement('span');
      d.className = 'odo-d';
      const v = document.createElement('span');
      v.className = 'odo-v';
      d.append(v);
      vis.append(d);
      const p = prev ? prev[prev.length - count + di] : undefined;
      const shown = p === undefined ? 0 : p;
      v.textContent = String(shown);
      slots.push({ el: d, v, target: +ch, shown, strip: null, anims: null });
      di++;
    }
    if (buf) addText(buf);
    sr.textContent = str;
  }

  function show(slot, digit) {
    slot.shown = digit;
    slot.v.textContent = String(digit);
  }

  function stop(slot, digit) {
    if (slot.anims) slot.anims.forEach((a) => a.cancel());
    if (slot.strip) slot.strip.remove();
    slot.anims = null;
    slot.strip = null;
    slot.el.classList.remove('is-rolling');
    show(slot, digit);
  }

  // Rolls one window from `from` to `to` (dir +1: digits come up from below, -1: down from above).
  function spin(slot, from, to, dir, turns, duration, delay) {
    const steps = turns * 10 + (dir > 0 ? (to - from + 10) % 10 : (from - to + 10) % 10);
    if (!steps) return stop(slot, to);
    const seq = new Array(steps + 1);
    for (let k = 0; k <= steps; k++) seq[k] = (((from + dir * k) % 10) + 10) % 10;
    if (dir < 0) seq.reverse();
    const strip = document.createElement('span');
    strip.className = 'odo-strip';
    strip.textContent = seq.join('\n');
    slot.v.textContent = String(to); // keeps the window's width (tabular digits: all the same)
    slot.el.append(strip);
    slot.el.classList.add('is-rolling');
    slot.strip = strip;
    const y0 = dir > 0 ? 0 : -steps;
    const y1 = dir > 0 ? -steps : 0;
    const over = Math.min(0.16, 0.05 + steps * 0.004) * -dir; // small settle past the target, then back
    const move = strip.animate(
      [
        { transform: `translate3d(0, ${y0}em, 0)`, easing: 'cubic-bezier(.3, .2, .12, 1)' },
        { transform: `translate3d(0, ${y1 + over}em, 0)`, offset: 0.86, easing: 'cubic-bezier(.45, 0, .35, 1)' },
        { transform: `translate3d(0, ${y1}em, 0)` },
      ],
      { duration, delay, fill: 'both' },
    );
    slot.anims = [move];
    if (o.blur && steps > 3) {
      const b = o.blur * Math.min(1, steps / 12);
      slot.anims.push(
        strip.animate(
          [
            { filter: 'blur(0em)' },
            { filter: `blur(${b}em)`, offset: 0.1 },
            { filter: `blur(${b * 0.85}em)`, offset: 0.45 },
            { filter: 'blur(0em)', offset: 0.74 },
            { filter: 'blur(0em)' },
          ],
          { duration, delay, fill: 'both' },
        ),
      );
    }
    pending++;
    move.onfinish = () => {
      if (slot.strip !== strip) return;
      stop(slot, to);
      if (--pending <= 0) (pending = 0), (state = 'done');
    };
  }

  function turnsFor(i, n, fallback) {
    if (Array.isArray(o.turns)) return o.turns[Math.min(i, o.turns.length - 1)];
    if (typeof o.turns === 'number') return o.turns;
    return fallback(i, n);
  }

  function stopAll() {
    slots.forEach((s) => stop(s, s.strip ? s.target : s.shown));
    pending = 0;
  }

  /** Rolls from the zero state to the value. No-op unless the odometer is in its zero state. */
  el.play = ({ delay = 0, instant = false } = {}) => {
    if (state !== 'zero') return el;
    if (instant || !slots.length) {
      slots.forEach((s) => stop(s, s.target));
      state = 'done';
      return el;
    }
    state = 'playing';
    const n = slots.length;
    slots.forEach((s, i) => {
      const t = turnsFor(i, n, (k, m) => (k === 0 && m > 1 ? 2 : k === 0 ? 2 : 1));
      spin(s, s.shown, s.target, 1, t, o.duration + i * o.stagger, delay);
    });
    if (!pending) state = 'done';
    return el;
  };

  /**
   * Rolls to a new formatted value. In the zero state it only changes what play() will roll to.
   * Options: instant, delay (ms), turns (extra turns for every digit, default 1; 0 = only changed
   * digits roll, the short way), duration (ms, default 85 % of the play duration).
   */
  el.set = (text, { instant = false, delay = 0, turns = 1, duration = Math.round(o.duration * 0.85) } = {}) => {
    const next = String(text);
    if (state === 'zero') {
      target = next;
      build(next, null);
      return el;
    }
    if (next === target && !instant) return el;
    const prev = slots.map((s) => (s.strip ? s.target : s.shown));
    const dir = numeric(next) >= numeric(target) ? 1 : -1;
    stopAll();
    target = next;
    build(next, prev);
    if (instant) {
      slots.forEach((s) => stop(s, s.target));
      state = 'done';
      return el;
    }
    state = 'playing';
    slots.forEach((s, i) => {
      if (turns <= 0 && s.shown === s.target) return;
      spin(s, s.shown, s.target, dir, Math.max(0, turns), duration + i * o.stagger, delay);
    });
    if (!pending) state = 'done';
    return el;
  };

  /** Back to the zero state (every digit 0), ready to play() again. */
  el.reset = () => {
    slots.forEach((s) => stop(s, 0));
    pending = 0;
    state = 'zero';
    return el;
  };

  /** Jumps every running roll to its end. */
  el.finish = () => {
    if (state === 'zero') return el.play({ instant: true });
    slots.forEach((s) => stop(s, s.target));
    state = 'done';
    return el;
  };

  Object.defineProperty(el, 'value', { get: () => target });

  build(target, null);
  if (o.zero) el.setAttribute('data-play', '');
  else slots.forEach((s) => show(s, s.target));
  return el;
}
