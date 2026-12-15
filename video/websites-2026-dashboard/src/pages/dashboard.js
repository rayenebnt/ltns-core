// « Tableau de bord » (SPEC §7.1), the hero page of Vigie (crop/c109.png). Left: the head (greeting,
// « Bon retour, Inès », period menu, report button), three stat cards (odometers + mini charts that
// re-roll and morph with the period), « Activité opérationnelle » (line chart, Mensuel | Hebdo) and
// « Flux de patients » (radial gauge). Right: the live « Moniteur patient » (canvas ECG and pleth
// swept like a real monitor, vitals that drift, bed tabs) and « Équipe de garde ».
// Everything shown is fictional (src/data/hospital.js).
import './dashboard.css';
import {
  Activity, ArrowUpRight, Bell, Calendar, CalendarDays, ChartColumn, Check, ChevronDown, Download,
  Droplet, EllipsisVertical, Heart, Hospital, Siren, Thermometer, Users, Wind,
} from 'lucide';
import { h, icon, pageHead, seg, rich } from '../ui/dom.js';
import { odometer } from '../ui/odometer.js';
import { sparkArea, miniBars, barcode, lineChart, radialBars } from '../ui/charts.js';
import { avatar, initials } from '../ui/avatars.js';
import { dec, dayDate, monthYear, MONTHS, MONTHS_LONG, NBSP, NNBSP, NDASH, int } from '../ui/fmt.js';
import {
  STATS, PERIODS, DEFAULT_PERIOD, OPERATIONS, OPERATIONS_SERIES, FLUX, MONITOR, ON_CALL, ON_CALL_READY,
  STATUS, SURGERIES_IN_PROGRESS, USER,
} from '../data/hospital.js';

const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); // 'RÉA-04' -> 'rea-04'
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.round(rand(a, b));
const PERIOD_LABEL = Object.fromEntries(PERIODS.map((p) => [p.id, p.label]));

/* ------------------------------------------------------------------------------------------------
 * small helpers
 * ---------------------------------------------------------------------------------------------- */

/** Swaps the text of an inline-block span with a short blur + slide (the old one leaves upward).
 *  `box`: an element whose width follows the new text smoothly (the period button). */
function swapText(el, text, { dir = 1, box = null } = {}) {
  if (el.dataset.text === text) return;
  el.dataset.text = text;
  const tok = (el._swap = {});
  const out = el.animate(
    [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: `translateY(${-0.35 * dir}em)`, filter: 'blur(3px)' }],
    { duration: 140, easing: 'cubic-bezier(.55, 0, .85, .3)', fill: 'forwards' },
  );
  out.onfinish = () => {
    if (el._swap !== tok) return;
    const w0 = box ? box.getBoundingClientRect().width : 0; // as drawn, even mid-morph
    if (box && box._morph) box._morph.cancel(); // so that w1 below is the natural width
    el.textContent = text;
    out.cancel();
    if (box) {
      const w1 = box.getBoundingClientRect().width;
      if (Math.abs(w1 - w0) > 0.5) {
        box.classList.add('dash-morphing');
        const a = (box._morph = box.animate([{ width: `${w0}px` }, { width: `${w1}px` }], { duration: 460, easing: EASE }));
        a.onfinish = () => {
          if (box._morph !== a) return;
          box._morph = null;
          box.classList.remove('dash-morphing');
        };
      } else {
        box._morph = null;
        box.classList.remove('dash-morphing');
      }
    }
    el.animate(
      [{ opacity: 0, transform: `translateY(${0.35 * dir}em)`, filter: 'blur(3px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 340, easing: EASE },
    );
  };
}

/** Cross-fades a block: fades `el` out, calls fill() to rebuild its content, fades it back in. */
function crossfade(el, fill, { instant = false } = {}) {
  const tok = (el._fade = {});
  if (instant) {
    fill();
    return;
  }
  const out = el.animate(
    [{ opacity: 1, transform: 'none', filter: 'blur(0)' }, { opacity: 0, transform: 'translateY(-.25rem)', filter: 'blur(4px)' }],
    { duration: 150, easing: 'cubic-bezier(.55, 0, .85, .3)', fill: 'forwards' },
  );
  out.onfinish = () => {
    if (el._fade !== tok) return;
    fill();
    out.cancel();
    el.animate(
      [{ opacity: 0, transform: 'translateY(.3rem)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 380, easing: EASE },
    );
  };
}

const kebab = (label = 'Plus d’options') =>
  h('button.kebab', { type: 'button', 'data-hover': '', 'aria-label': label, 'aria-haspopup': 'menu' }, icon(EllipsisVertical));

/** The four period hints of the menu, from the fictional now (lun. 16 nov. 2026). */
function periodHints(now) {
  const d = new Date(now.getTime());
  const dow = (d.getDay() + 6) % 7; // 0 = Monday
  const mon = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
  const sun = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow + 6);
  const week = mon.getMonth() === sun.getMonth()
    ? `${mon.getDate()}${NDASH}${sun.getDate()} ${MONTHS[sun.getMonth()]}`
    : `${mon.getDate()} ${MONTHS[mon.getMonth()]}${NDASH}${sun.getDate()} ${MONTHS[sun.getMonth()]}`;
  const q = Math.floor(d.getMonth() / 3) * 3;
  return { jour: dayDate(d), semaine: week, mois: MONTHS_LONG[d.getMonth()], trimestre: `${MONTHS[q]}${NDASH}${MONTHS[q + 2]}` };
}

/* ------------------------------------------------------------------------------------------------
 * The scope: ECG (lead II) and pleth, drawn on a canvas like a bedside monitor. A write head sweeps
 * left to right at « 25 mm/s », leaves the new trace behind it and erases a short gap ahead of it
 * (the previous sweep stays visible, slightly dimmer). The ECG is synthesised beat by beat from the
 * current heart rate (PQRST as a sum of gaussians), so the trace, the FC tile and the beating heart
 * always agree. DPR-aware, paused when the page or the card is not visible.
 * ---------------------------------------------------------------------------------------------- */

const SPEED = 9.2; // rem per second: about 2.8 beats across the panel at 72 bpm
const GAP = 1.2; // rem erased ahead of the write head
const AGE_FADE = 0.5; // the oldest trace (just after the gap) is drawn at 50 % alpha

// ECG morphology per bed (amplitudes relative to R; `qrs` widens the complex; `af` adds
// fibrillatory waves instead of a P wave; `st` depresses the ST segment).
const MORPH = {
  stable: { p: 0.12, q: -0.1, r: 1, s: -0.24, st: 0, t: 0.3, qrs: 1, af: 0 },
  surveillance: { p: 0, q: -0.05, r: 0.84, s: -0.34, st: 0, t: 0.15, qrs: 1.35, af: 0.04 },
  critique: { p: 0.09, q: -0.08, r: 0.92, s: -0.2, st: -0.07, t: 0.17, qrs: 1, af: 0 },
};

const gauss = (x, a, mu, s) => {
  const d = (x - mu) / s;
  return a * Math.exp(-0.5 * d * d);
};
const gauss2 = (x, a, mu, s1, s2) => {
  const d = (x - mu) / (x < mu ? s1 : s2);
  return a * Math.exp(-0.5 * d * d);
};

function parseRgb(str) {
  const m = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/.exec(str || '');
  return m ? [+m[1], +m[2], +m[3]] : [255, 255, 255];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${clamp(a, 0, 1).toFixed(3)})`;

function createScope(ctx, { hr, rr, onBeat }) {
  const canvas = h('canvas.dash-scope-cv');
  const probeE = h('i.dash-scope-probe.is-ecg');
  const probeP = h('i.dash-scope-probe.is-pleth');
  const el = h('div.dash-scope', { 'data-play': '', role: 'img', 'aria-label': 'Tracé ECG et pléthysmographie en direct' },
    canvas,
    h('span.dash-scope-lab.is-ecg', `II · 25${NBSP}mm/s`),
    h('span.dash-scope-lab.is-pleth', 'Pleth'),
    probeE, probeP);
  const g = canvas.getContext('2d', { alpha: true });

  let W = 0; // CSS px
  let H = 0;
  let dpr = 1;
  let remPx = 16;
  let ecg = new Float32Array(0);
  let ple = new Float32Array(0);
  let head = 0; // write head, CSS px (fractional)
  let sweeps = 0; // completed sweeps since the last restart
  let simT = 0; // simulated seconds
  let beats = []; // { t: R peak time, k: time scale of the waves }
  let lastBeat = -1;
  let morph = MORPH.stable;
  let amp = 1;
  let jitter = 0;
  let played = false;
  let inView = true;
  let stopFrame = null;
  let colE = [63, 226, 142];
  let colP = [93, 180, 255];

  function readColors() {
    colE = parseRgb(getComputedStyle(probeE).color);
    colP = parseRgb(getComputedStyle(probeP).color);
  }

  function measure() {
    const w = Math.round(el.clientWidth);
    const hh = Math.round(el.clientHeight);
    const d = Math.min(3, window.devicePixelRatio || 1);
    if (!w || !hh) return false;
    remPx = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    if (w === W && hh === H && d === dpr) return true;
    const wChanged = w !== W;
    W = w;
    H = hh;
    dpr = d;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    if (wChanged) {
      // a new width: start a fresh sweep (resizing while filming is not a thing)
      ecg = new Float32Array(W + 1);
      ple = new Float32Array(W + 1);
      head = 0;
      sweeps = 0;
    }
    readColors();
    draw();
    return true;
  }

  const respHz = () => (rr() || 16) / 60;

  function schedule(until) {
    if (!beats.length) beats.push({ t: simT + 0.28, k: 1 });
    while (beats[beats.length - 1].t < until) {
      const base = 60 / clamp(hr() || 72, 30, 220);
      const rrS = base * (1 + jitter * (Math.random() * 2 - 1));
      beats.push({ t: beats[beats.length - 1].t + rrS, k: clamp(Math.sqrt(rrS / 0.83), 0.7, 1.12) });
    }
    while (beats.length > 2 && beats[0].t < simT - 2.5) beats.shift();
  }

  function ecgAt(t) {
    const M = morph;
    let v = 0;
    for (const b of beats) {
      const x = t - b.t;
      if (x < -0.4 || x > 0.75) continue;
      const k = b.k;
      const w = M.qrs;
      if (M.p) v += gauss(x, M.p, -0.165 * k, 0.024);
      v += gauss(x, M.q, -0.03 * w, 0.009 * w);
      v += gauss(x, M.r, 0, 0.0105 * w);
      v += gauss(x, M.s, 0.03 * w, 0.011 * w);
      if (M.st) v += gauss(x, M.st, 0.13 * k, 0.05 * k);
      v += gauss(x, M.t, 0.27 * k, 0.052 * k);
    }
    if (M.af) v += M.af * (0.6 * Math.sin(t * 35.8) + 0.4 * Math.sin(t * 52.1 + 1.3));
    v += 0.035 * Math.sin(t * 2 * Math.PI * respHz()); // breathing moves the baseline a little
    v += 0.008 * (Math.sin(t * 97.3) + Math.sin(t * 61.7 + 2)); // a hair of noise
    return v;
  }

  function plethAt(t) {
    let v = 0;
    for (const b of beats) {
      const x = t - b.t - 0.16; // pulse transit time
      if (x < -0.15 || x > 1.1) continue;
      const k = b.k;
      v += gauss2(x, 1, 0.11 * k, 0.045 * k, 0.1 * k);
      v += gauss2(x, 0.3, 0.37 * k, 0.05 * k, 0.12 * k);
      v -= gauss(x, 0.07, 0.27 * k, 0.025 * k);
    }
    return v * amp * (1 + 0.07 * Math.sin(t * 2 * Math.PI * respHz()));
  }

  // y of a value: ECG in the top 58 % (baseline at 66 % of it), pleth below; the R peaks and the
  // pleth crests stay just under the « II · 25 mm/s » and « Pleth » labels
  const yE = (v) => H * 0.58 * 0.66 - v * H * 0.58 * 0.44;
  const yP = (v) => H * 0.58 + H * 0.42 * 0.88 - v * H * 0.42 * 0.58;

  function stroke(buf, yOf, col, headVal, core, glow) {
    const G = GAP * remPx;
    const hx = head;
    const parts = [];
    let s1 = 0;
    if (sweeps > 0 && hx + G > W) s1 = Math.ceil(hx + G - W);
    if (Math.floor(hx) >= s1) parts.push([s1, hx, true]);
    if (sweeps > 0) {
      const s2 = Math.ceil(hx + G);
      if (s2 < W) parts.push([s2, W - 1, false]);
    }
    for (const [a, b, current] of parts) {
      g.beginPath();
      g.moveTo(a, yOf(buf[a]));
      const end = Math.floor(b);
      for (let x = a + 1; x <= end; x++) g.lineTo(x, yOf(buf[x]));
      if (current) g.lineTo(hx, yOf(headVal));
      const ageA = current ? (hx - a) / W : (hx + W - a) / W;
      const ageB = current ? 0 : (hx + W - b) / W;
      const grad = g.createLinearGradient(a, 0, Math.max(a + 1, b), 0);
      grad.addColorStop(0, rgba(col, 1 - AGE_FADE * ageA));
      grad.addColorStop(1, rgba(col, 1 - AGE_FADE * ageB));
      g.strokeStyle = grad;
      g.globalAlpha = 0.17;
      g.lineWidth = glow;
      g.stroke();
      g.globalAlpha = 1;
      g.lineWidth = core;
      g.stroke();
    }
  }

  function dot(x, y, col, r) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r * 4);
    glow.addColorStop(0, rgba(col, 0.55));
    glow.addColorStop(1, rgba(col, 0));
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, r * 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgba(col, 1);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  function draw() {
    if (!W || !H) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    if (!played) return;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    const eNow = ecgAt(simT);
    const pNow = plethAt(simT);
    stroke(ecg, yE, colE, eNow, 0.105 * remPx, 0.42 * remPx);
    stroke(ple, yP, colP, pNow, 0.095 * remPx, 0.38 * remPx);
    dot(head, yE(eNow), colE, 0.13 * remPx);
    dot(head, yP(pNow), colP, 0.11 * remPx);
  }

  // advance the simulation by dt seconds: write every column the head passes
  function advance(dt) {
    const speed = SPEED * remPx;
    const t0 = simT;
    const h0 = head;
    simT += dt;
    schedule(simT + 1.2);
    const h1 = h0 + speed * dt;
    for (let c = Math.floor(h0) + 1; c <= Math.floor(h1); c++) {
      const tc = t0 + (c - h0) / speed;
      const col = c % W;
      ecg[col] = ecgAt(tc);
      ple[col] = plethAt(tc);
    }
    head = h1;
    while (head >= W) {
      head -= W;
      sweeps++;
    }
    for (const b of beats) {
      if (b.t > t0 && b.t <= simT && b.t > lastBeat) {
        lastBeat = b.t;
        onBeat && onBeat();
      }
    }
  }

  function step(now, dtMs) {
    if (!W && !measure()) return;
    if (window.devicePixelRatio !== dpr && Math.min(3, window.devicePixelRatio || 1) !== dpr) measure();
    advance(Math.min(dtMs, 50) / 1000);
    draw();
  }

  function sync() {
    const on = played && inView && !document.hidden;
    if (on && !stopFrame) stopFrame = ctx.frame(step);
    else if (!on && stopFrame) {
      stopFrame();
      stopFrame = null;
    }
  }

  /** New patient: a fresh sweep from the left edge with the new rhythm. */
  function setPatient(m, { restart = true } = {}) {
    morph = MORPH[m.status] || MORPH.stable;
    amp = m.wave ? m.wave.amp : 1;
    jitter = (m.wave ? m.wave.irregular : 0) * 0.45;
    if (!restart) return;
    beats = [];
    lastBeat = simT;
    head = 0;
    sweeps = 0;
    draw();
  }

  // a full sweep at once (play({ instant: true })): the panel looks like it has been running
  function prefill() {
    if (!W && !measure()) return;
    const speed = SPEED * remPx;
    const steps = Math.ceil(W / speed / 0.016);
    for (let i = 0; i < steps; i++) advance(0.016);
  }

  el.play = ({ delay = 0, instant = false } = {}) => {
    if (played) return el;
    const go = () => {
      if (played) return;
      played = true;
      measure();
      if (instant) prefill();
      draw();
      sync();
    };
    if (instant || delay <= 0) go();
    else ctx.timeout(go, delay);
    return el;
  };

  // size, visibility, theme
  const ro = new ResizeObserver(() => measure());
  ro.observe(el);
  const io = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting;
    sync();
  });
  io.observe(el);
  ctx.onCleanup(() => {
    ro.disconnect();
    io.disconnect();
  });
  document.addEventListener('visibilitychange', sync, { signal: ctx.signal });
  window.addEventListener('vigie:theme', () => requestAnimationFrame(() => {
    readColors();
    draw();
  }), { signal: ctx.signal });

  return { el, setPatient, get played() { return played; } };
}

/* ------------------------------------------------------------------------------------------------
 * « Moniteur patient »
 * ---------------------------------------------------------------------------------------------- */

function monitorCard(ctx) {
  let cur = 0;
  const base = () => MONITOR[cur].vitals;
  // the live values (they drift around the patient's own values)
  const live = { ...MONITOR[0].vitals };

  // vital tiles: odometers that drift with short rolls
  const odo = {
    hr: odometer(int(live.hr)),
    spo2: odometer(int(live.spo2)),
    sys: odometer(int(live.sys)),
    dia: odometer(int(live.dia)),
    rr: odometer(int(live.rr)),
  };
  const heart = icon(Heart, { className: 'dash-vital-ico is-heart' });
  const tile = (key, color, ico, label, value, unit) =>
    h('div.dash-vital', { 'data-vital': key, style: { '--c': `var(--${color})` } },
      h('div.dash-vital-lab', ico, h('span', label)),
      h('div.dash-vital-val', value, h('span.dash-vital-unit', unit)));
  const tiles = {
    hr: tile('hr', 'ecg', heart, 'FC', odo.hr, 'bpm'),
    spo2: tile('spo2', 'spo2', icon(Droplet, { className: 'dash-vital-ico' }), rich('SpO₂'), odo.spo2, '%'),
    nibp: tile('nibp', 'nibp', icon(Activity, { className: 'dash-vital-ico' }), 'PNI',
      [odo.sys, h('span.dash-vital-dia', '/', odo.dia)], 'mmHg'),
    rr: tile('rr', 'resp', icon(Wind, { className: 'dash-vital-ico' }), 'FR', odo.rr, '/min'),
  };
  const vitals = h('div.dash-vitals', Object.values(tiles));

  function paintAlarms(m) {
    const v = m.vitals;
    tiles.hr.classList.toggle('is-alarm', v.hr >= 110 || v.hr <= 45);
    tiles.spo2.classList.toggle('is-alarm', v.spo2 <= 91);
    tiles.spo2.classList.toggle('is-warn', v.spo2 > 91 && v.spo2 <= 94);
    tiles.nibp.classList.toggle('is-warn', v.sys <= 95 || v.sys >= 135);
    tiles.rr.classList.toggle('is-warn', v.rr >= 22);
  }

  // the heart icon beats with every QRS drawn by the scope
  const beat = () => {
    heart.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.38)', offset: 0.16 }, { transform: 'scale(.94)', offset: 0.5 }, { transform: 'scale(1)' }],
      { duration: 420, easing: 'ease-out' },
    );
  };
  const scope = createScope(ctx, { hr: () => live.hr, rr: () => live.rr, onBeat: beat });

  // patient row
  const whoIn = h('div.dash-mon-who-in');
  const who = h('div.dash-mon-who', whoIn);
  const fillWho = (m) => {
    whoIn.replaceChildren(
      initials(m.name, { size: 2.35, tone: 'glass' }),
      h('div.dash-mon-name', m.name),
      h('span.status.is-sm', { class: [m.pill, m.status === 'critique' && 'is-pulse'] }, m.statusLabel),
      h('div.dash-mon-sub', m.subtitle),
    );
  };

  // footer: doctor + temperature
  const footIn = h('div.dash-mon-foot-in');
  const foot = h('div.dash-mon-foot', footIn);
  const fillFoot = (m) => {
    footIn.replaceChildren(
      h('span.dash-mon-ref', 'Médecin référent'),
      h('b', m.referentText),
      h('span.dash-mon-temp', { class: { 'is-fever': m.vitals.temp >= 38 } }, icon(Thermometer), `${dec(m.vitals.temp)}${NNBSP}°C`),
    );
  };

  // bed tabs (a segmented control with a light thumb)
  const tabs = seg(MONITOR.map((m) => ({
    value: m.bed,
    label: [h('span.dot', { class: [m.tone, m.status === 'critique' && 'is-blink'] }), m.bed],
  })), {
    value: MONITOR[0].bed,
    size: 'sm',
    label: 'Lits surveillés',
    className: 'dash-mon-tabs',
    onChange: (bed) => select(MONITOR.findIndex((m) => m.bed === bed)),
  });

  // « Prévenir l’équipe » -> « Équipe prévenue » (green) for 3 s
  let sentTimer = 0;
  const notify = h('button.dash-notify', {
    type: 'button',
    'data-hover': '',
    onClick: () => {
      if (notify.classList.contains('is-sent')) return;
      notify.classList.add('is-sent');
      notify.setAttribute('aria-live', 'polite');
      clearTimeout(sentTimer);
      sentTimer = ctx.timeout(() => notify.classList.remove('is-sent'), 3000);
    },
  },
  h('span.dash-notify-bg', { 'aria-hidden': 'true' }),
  h('span.dash-notify-in',
    h('span.dash-notify-a', icon(Bell, { className: 'dash-bell' }), 'Prévenir l’équipe'),
    h('span.dash-notify-b', icon(Check, { stroke: 2.4 }), 'Équipe prévenue')));

  const card = h('section.card.is-dark.dash-mon', { 'data-order': 0, 'data-status': MONITOR[0].status },
    h('div.dash-mon-head',
      h('div.dash-mon-titles', h('span.dash-live', 'EN DIRECT'), h('h2.card-title', 'Moniteur patient')),
      tabs),
    who,
    scope.el,
    vitals,
    foot,
    notify);

  function apply(m, { animate }) {
    card.dataset.status = m.status;
    crossfade(whoIn, () => fillWho(m), { instant: !animate });
    crossfade(footIn, () => fillFoot(m), { instant: !animate });
    Object.assign(live, m.vitals);
    const opts = animate ? {} : { instant: true };
    odo.hr.set(int(live.hr), opts);
    odo.spo2.set(int(live.spo2), opts);
    odo.sys.set(int(live.sys), opts);
    odo.dia.set(int(live.dia), opts);
    odo.rr.set(int(live.rr), opts);
    paintAlarms(m);
  }

  function select(i, { animate = true } = {}) {
    if (i < 0 || i === cur) return;
    cur = i;
    const m = MONITOR[i];
    if (tabs.value !== m.bed) tabs.set(m.bed);
    apply(m, { animate });
    if (animate && scope.played) {
      // the traces fade out, then a new sweep starts from the left with the new rhythm
      const cv = scope.el.querySelector('canvas');
      const out = cv.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-in', fill: 'forwards' });
      out.onfinish = () => {
        scope.setPatient(m);
        out.cancel();
      };
    } else scope.setPatient(m);
  }

  // drift: every 1–2 s some values move by a unit or two around the patient's own values
  let drifting = false;
  let nextDrift = 0;
  function drift() {
    if (document.hidden || performance.now() < nextDrift) return;
    nextDrift = performance.now() + rand(1000, 2000);
    const b = base();
    live.hr = clamp(live.hr + randInt(-2, 2), b.hr - 3, b.hr + 3);
    odo.hr.set(int(live.hr), { turns: 0, duration: 520 });
    if (Math.random() < 0.35) {
      live.spo2 = clamp(live.spo2 + randInt(-1, 1), b.spo2 - 1, Math.min(100, b.spo2 + 1));
      odo.spo2.set(int(live.spo2), { turns: 0, duration: 520 });
    }
    if (Math.random() < 0.4) {
      live.rr = clamp(live.rr + randInt(-1, 1), b.rr - 2, b.rr + 2);
      odo.rr.set(int(live.rr), { turns: 0, duration: 520 });
    }
    if (Math.random() < 0.18) {
      live.sys = clamp(live.sys + randInt(-2, 2), b.sys - 3, b.sys + 3);
      live.dia = clamp(live.dia + randInt(-1, 1), b.dia - 2, b.dia + 2);
      odo.sys.set(int(live.sys), { turns: 0, duration: 520 });
      odo.dia.set(int(live.dia), { turns: 0, duration: 520 });
    }
  }
  // the tiles' odometers roll in with the reveal; the drift starts once they have landed
  const startDrift = (delay) => {
    if (drifting) return;
    drifting = true;
    nextDrift = performance.now() + delay + 1900;
    ctx.interval(drift, 250);
  };
  vitals.setAttribute('data-play', '');
  vitals.play = ({ delay = 0, instant = false } = {}) => {
    startDrift(instant ? 0 : delay);
    return vitals;
  };

  fillWho(MONITOR[0]);
  fillFoot(MONITOR[0]);
  paintAlarms(MONITOR[0]);
  scope.setPatient(MONITOR[0], { restart: false });

  // tour targets
  ctx.register('dashboard.monitor', card);
  ctx.register('dashboard.monitor.scope', scope.el);
  ctx.register('dashboard.monitor.vitals', vitals);
  ctx.register('dashboard.monitor.notify', notify);
  ctx.register('dashboard.monitor.tabs', tabs);
  tabs.querySelectorAll('.seg-btn').forEach((b) => ctx.register(`dashboard.monitor.tab.${slug(b.dataset.value)}`, b));

  return { card, select };
}

/* ------------------------------------------------------------------------------------------------
 * the page
 * ---------------------------------------------------------------------------------------------- */

export default {
  id: 'dashboard',
  render(ctx) {
    const now = ctx.now();
    const hour = now.getHours();
    const hello = hour >= 17 || hour < 5 ? 'Bonsoir' : 'Bonjour';
    let period = DEFAULT_PERIOD;
    const S0 = STATS[period];

    /* ---- head: greeting, title, period menu, report */
    const periodLabel = h('span.dash-swap', { 'data-text': PERIOD_LABEL[period] }, PERIOD_LABEL[period]);
    const periodBtn = h('button.btn.dash-period', {
      type: 'button', 'data-hover': '', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
      onClick: () => {
        const hints = periodHints(ctx.now());
        const pop = ctx.menu(periodBtn, PERIODS.map((p) => ({ label: p.label, value: p.id, hint: hints[p.id], checked: p.id === period })), {
          align: 'start', width: 15.5, className: 'dash-period-menu', onSelect: (id) => setPeriod(id),
        });
        if (pop) pop.querySelectorAll('.menu-item').forEach((b, i) => b.setAttribute('data-tour', `dashboard.period.${PERIODS[i].id}`));
      },
    }, icon(Calendar), periodLabel, icon(ChevronDown, { className: 'dash-chev' }));

    const dlIcon = icon(Download, { className: 'dash-dl' });
    const download = h('button.btn.dash-download', {
      type: 'button', 'data-hover': '',
      onClick: () => {
        dlIcon.animate([{ transform: 'none' }, { transform: 'translateY(.28rem)', offset: 0.35 }, { transform: 'translateY(-.06rem)', offset: 0.7 }, { transform: 'none' }], { duration: 560, easing: EASE });
        ctx.toast();
      },
    }, 'Télécharger le rapport', dlIcon);

    const head = pageHead({
      eyebrow: [
        h('span.status.ok.is-white.is-sm.is-pulse.dash-chip', `${int(SURGERIES_IN_PROGRESS)} interventions en cours`),
        h('span', `${hello}, voici votre hôpital aujourd’hui`),
      ],
      title: ['Bon retour,', h('br')],
      em: USER.firstName,
      hero: true,
      actions: [periodBtn, download],
    });

    /* ---- stat cards */
    const delta = (odo) => h('span.kpi-delta.up', icon(ArrowUpRight, { stroke: 2.2 }), odo);
    const stat = {
      rdv: { value: odometer(S0.rendezVous.text), chart: sparkArea(S0.rendezVous.spark), d: odometer(S0.rendezVous.deltaText), cmp: h('span.dash-swap', { 'data-text': S0.rendezVous.compare }, S0.rendezVous.compare) },
      pat: { value: odometer(S0.patients.text), chart: miniBars(S0.patients.bars), d: odometer(S0.patients.deltaText), cmp: h('span.dash-swap', { 'data-text': S0.patients.compare }, S0.patients.compare) },
      alr: { value: odometer(S0.alertes.text), chart: barcode(S0.alertes.barcode), d: odometer(S0.alertes.actionText) },
    };
    const statCard = (key, label, ic, s, foot, order) =>
      h('section.card.dash-stat', { 'data-hover': '', 'data-order': order, 'data-stat': key },
        h('div.card-head', h('span.icon-dot', icon(ic)), h('h2.card-title', label)),
        h('div.dash-stat-row', h('div.kpi-value', s.value), s.chart),
        h('div.kpi-foot', foot));
    const stats = h('div.dash-stats',
      statCard('rendez-vous', 'Rendez-vous', CalendarDays, stat.rdv, [delta(stat.rdv.d), stat.rdv.cmp], 1),
      statCard('patients', 'Patients actifs', Users, stat.pat, [delta(stat.pat.d), stat.pat.cmp], 2),
      statCard('alertes', 'Alertes critiques', Siren, stat.alr, [h('span.dot.danger'), h('span.kpi-delta', stat.alr.d), h('span', 'nécessitent une action immédiate')], 3));

    function setPeriod(id) {
      if (!STATS[id] || id === period) return;
      const dir = PERIODS.findIndex((p) => p.id === id) > PERIODS.findIndex((p) => p.id === period) ? 1 : -1;
      period = id;
      const S = STATS[id];
      swapText(periodLabel, PERIOD_LABEL[id], { dir, box: periodBtn });
      stat.rdv.value.set(S.rendezVous.text);
      stat.rdv.chart.update(S.rendezVous.spark, { duration: 700 });
      stat.rdv.d.set(S.rendezVous.deltaText);
      swapText(stat.rdv.cmp, S.rendezVous.compare, { dir });
      stat.pat.value.set(S.patients.text);
      stat.pat.chart.update(S.patients.bars);
      stat.pat.d.set(S.patients.deltaText);
      swapText(stat.pat.cmp, S.patients.compare, { dir });
      stat.alr.value.set(S.alertes.text);
      stat.alr.chart.update(S.alertes.barcode);
      stat.alr.d.set(S.alertes.actionText);
    }

    /* ---- Activité opérationnelle */
    let opMode = 'mensuel';
    const opData = (m) => ({
      labels: OPERATIONS[m].labels,
      series: [
        { name: OPERATIONS_SERIES.admissions, values: OPERATIONS[m].admissions },
        { name: OPERATIONS_SERIES.sorties, values: OPERATIONS[m].sorties },
      ],
      area: { name: OPERATIONS_SERIES.capacite, values: OPERATIONS[m].capacite },
    });
    const ops = lineChart({
      ...opData(opMode),
      className: 'dash-ops-chart',
      tipTitle: (i, label) => (opMode === 'mensuel' ? monthYear(new Date(2026, i, 1), { capitalize: true }) : `Semaine ${String(label).replace(/\D/g, '')}`),
    });
    const opSeg = seg([{ value: 'mensuel', label: 'Mensuel' }, { value: 'hebdo', label: 'Hebdo' }], {
      value: opMode,
      size: 'sm',
      label: 'Période du graphique',
      className: 'dash-ops-seg',
      onChange: (m) => {
        opMode = m;
        ops.update(opData(m), { duration: 600 });
      },
    });
    const legendItem = (tok, label) => h('span.dash-legend-item', h('i', { style: { background: `var(--${tok})` } }), label);
    const opsKebab = kebab();
    opsKebab.addEventListener('click', () => ctx.menu(opsKebab, [
      { label: 'Voir les rapports', value: 'rapports', icon: ChartColumn },
      { label: 'Exporter les données', value: 'export', icon: Download },
    ], { align: 'end', onSelect: (v) => (v === 'rapports' ? ctx.navigate('rapports') : ctx.toast()) }));
    const activity = h('section.card.dash-ops', { 'data-order': 4, 'data-hover': '' },
      h('div.card-head',
        h('div',
          h('h2.card-title', 'Activité opérationnelle'),
          h('p.card-sub.dash-legend',
            legendItem('ink-2', OPERATIONS_SERIES.admissions),
            legendItem('chart-2', OPERATIONS_SERIES.sorties),
            legendItem('chart-area', OPERATIONS_SERIES.capacite))),
        h('div.card-actions', opSeg, opsKebab)),
      ops);

    /* ---- Flux de patients */
    let admissions = FLUX.value;
    const capacity = Math.round(FLUX.value / FLUX.ratio);
    const fluxNum = odometer(FLUX.text);
    const gauge = radialBars({ value: FLUX.ratio, className: 'dash-flux-gauge' });
    gauge.center.append(
      h('div.dash-flux-num', fluxNum),
      h('div.dash-flux-lab', FLUX.label),
      h('div.dash-flux-delta', h('b', icon(ArrowUpRight, { stroke: 2.2 }), odometer(FLUX.deltaText)), FLUX.compare));
    const fluxKebab = kebab();
    fluxKebab.addEventListener('click', () => ctx.menu(fluxKebab, [
      { label: 'Voir les services', value: 'services', icon: Hospital },
      { label: 'Exporter les données', value: 'export', icon: Download },
    ], { align: 'end', onSelect: (v) => (v === 'services' ? ctx.navigate('services') : ctx.toast()) }));
    const flux = h('section.card.dash-flux', { 'data-order': 5, 'data-hover': '' },
      h('div.card-head', h('h2.card-title', 'Flux de patients'), h('div.card-actions', fluxKebab)),
      h('div.dash-flux-body', gauge));
    // live: a new arrival (« passage ») every 9–15 s (the gauge follows once a bar's worth has come in)
    let nextAdmit = performance.now() + rand(9000, 13000);
    ctx.interval(() => {
      if (document.hidden || !gauge.played || performance.now() < nextAdmit) return;
      nextAdmit = performance.now() + rand(9000, 15000);
      admissions += 1;
      fluxNum.set(int(admissions), { turns: 0, duration: 600 });
      gauge.update(Math.min(1, admissions / capacity));
    }, 1000);

    /* ---- Moniteur patient */
    const mon = monitorCard(ctx);

    /* ---- Équipe de garde */
    const team = h('section.card.dash-team', { 'data-order': 6 },
      h('div.card-head', h('h2.card-title', 'Équipe de garde'), h('span.status.ok.is-sm', `${int(ON_CALL_READY)} de garde`)),
      h('div.dash-team-list', { 'data-cascade': '' }, ON_CALL.map((o) => {
        const p = o.provider;
        const st = STATUS[p.status];
        const row = h('button.dash-team-row', {
          type: 'button', 'data-hover': '', 'data-id': o.id,
          'aria-label': `${p.name}, ${o.subtitle}, ${st.label}`,
          onClick: () => ctx.navigate('equipe', { focus: o.id }),
        },
        avatar(p.avatar, { size: 2.8, status: p.status, ring: false, alt: '' }),
        h('span.dash-team-who', h('b', p.name), h('small', o.subtitle)),
        h('span.status.is-sm', { class: st.pill }, st.label));
        ctx.register(`dashboard.team.row.${o.id}`, row);
        return row;
      })));

    /* ---- tour targets */
    ctx.register('dashboard.period', periodBtn);
    ctx.register('dashboard.download', download);
    ctx.register('dashboard.stat.rendez-vous', stats.children[0]);
    ctx.register('dashboard.stat.patients', stats.children[1]);
    ctx.register('dashboard.stat.alertes', stats.children[2]);
    ctx.register('dashboard.activity', activity);
    ctx.register('dashboard.activity.seg', opSeg);
    opSeg.querySelectorAll('.seg-btn').forEach((b) => ctx.register(`dashboard.activity.${b.dataset.value === 'hebdo' ? 'weekly' : 'monthly'}`, b));
    ctx.register('dashboard.activity.chart', ops);
    ctx.register('dashboard.activity.kebab', opsKebab);
    ctx.register('dashboard.flux', flux);
    ctx.register('dashboard.flux.gauge', gauge);
    ctx.register('dashboard.flux.kebab', fluxKebab);
    ctx.register('dashboard.team', team);

    return h('div.dash',
      h('div.dash-main', head, stats, h('div.dash-row', activity, flux)),
      h('div.dash-side', mon.card, team));
  },
};
