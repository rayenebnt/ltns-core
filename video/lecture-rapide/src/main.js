// Moteur de la vidéo : tout l’affichage est calculé à partir du temps t (en secondes),
// ce qui permet pause, reprise, retour au début et captures exactes (?t=12.5).
import { buildTimeline } from './script.js';
import { createSound, renderOffline } from './audio.js';

const TL = buildTimeline();
const $ = (s) => document.querySelector(s);
const body = document.body;
const frame = $('#frame');
const stage = $('#stage');
const el = {
  q: $('.q'), band: $('#band'), word: $('#word'),
  pre: $('#word .pre'), orp: $('#word .orp'), post: $('#word .post'),
  speed: $('#speed'), wpm: $('#wpm'),
  shot: $('#shot'), l1: $('#l1'), bezel: $('#bezel'), form: $('#form'), typed: $('#typed'),
  snippet: $('#snippet'), url: $('#url'), live: $('#live'),
  end: $('#end'), logo: $('#end .logo'), deg: $('#end .logo span'), tag: $('#end .tag'), offer: $('#end .offer'), site: $('#end .site'),
};
const params = new URLSearchParams(location.search);
const sound = createSound(TL);
if (params.get('son') === '0' || params.has('muet')) sound.setMuted(true);

const TYPED = 'Bonjour, je voudrais un devis…';
const BAND_UP = 400; // le bandeau remonte pour laisser la place au téléphone

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const prog = (t, start, dur) => clamp01((t - start) / dur);
const outCubic = (x) => 1 - Math.pow(1 - x, 3);
const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outBack = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/\u202F/g, '<span class="nb"></span>');

// ---------- Mise à l’échelle : la scène 1080 × 1920 remplit l’écran ----------
function fit() {
  const W = frame.clientWidth || window.innerWidth;
  const H = frame.clientHeight || window.innerHeight;
  const s = Math.min(W / 1080, H / 1920);
  stage.style.transform = `translate(${(W - 1080 * s) / 2}px, ${(H - 1920 * s) / 2}px) scale(${s})`;
}
window.addEventListener('resize', fit);
window.addEventListener('orientationchange', fit);
window.visualViewport?.addEventListener('resize', fit);
fit();

// ---------- Mesure : où placer chaque mot pour que sa lettre rouge tombe sur le repère ----------
function measure() {
  const m = document.createElement('div');
  m.className = 'wfont measure';
  m.innerHTML = '<span></span><span></span><span></span>';
  frame.appendChild(m);
  const [a, b, c] = m.children;
  for (const w of TL.words) {
    const ch = [...w.text];
    w.html = [esc(ch.slice(0, w.orp).join('')), esc(ch[w.orp] || ''), esc(ch.slice(w.orp + 1).join(''))];
    a.innerHTML = w.html[0];
    b.innerHTML = w.html[1];
    c.innerHTML = w.html[2];
    const r = b.getBoundingClientRect();
    w.off = r.left + r.width / 2 - m.getBoundingClientRect().left;
  }
  m.remove();
}

let shownWord = -2;
function setWord(i) {
  if (i === shownWord) return;
  shownWord = i;
  if (i < 0) {
    el.word.style.visibility = 'hidden';
    return;
  }
  const w = TL.words[i];
  el.pre.innerHTML = w.html[0];
  el.orp.innerHTML = w.html[1];
  el.post.innerHTML = w.html[2];
  el.word.style.transform = `translate(${-w.off}px, -54%)`;
  el.word.style.visibility = 'visible';
}

function wordAt(t) {
  if (t >= TL.tLogo + 0.3) return -1;
  let lo = 0;
  let hi = TL.words.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (TL.words[mid].t0 <= t) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

// ---------- Rendu à l’instant t ----------
let isDark = null;
let segShown = -1;
let typedShown = -1;

function setVis(node, on) {
  const v = on ? 'visible' : 'hidden';
  if (node.style.visibility !== v) node.style.visibility = v;
}

function render(t) {
  const dark = t >= TL.tFlip;
  if (dark !== isDark) {
    isDark = dark;
    stage.classList.toggle('dark', dark);
    body.classList.toggle('dark', dark);
  }

  // question + vitesse (pendant le défi seulement)
  setVis(el.q, !dark);
  setVis(el.speed, !dark);
  if (!dark) {
    let s = 0;
    while (s + 1 < TL.segStarts.length && t >= TL.segStarts[s + 1].t) s++;
    if (s !== segShown) {
      segShown = s;
      el.wpm.textContent = TL.segStarts[s].wpm;
    }
    const ps = s > 0 ? prog(t, TL.segStarts[s].t, 0.35) : 1;
    el.speed.style.transform = `scale(${1 + 0.1 * (1 - outCubic(ps))})`;
  }

  // le mot
  setWord(wordAt(t));

  // le bandeau : remonte quand le téléphone arrive, s’efface avant le logo
  const up = inOutCubic(prog(t, TL.tShot, 0.5));
  el.band.style.transform = `translateY(${-BAND_UP * up}px)`;
  el.band.style.opacity = 1 - prog(t, TL.tLogo, 0.3);

  // le téléphone
  setVis(el.shot, t >= TL.tShot);
  if (t >= TL.tShot) {
    const rise = prog(t, TL.tShot + 0.05, 0.6);
    const away = inOutCubic(prog(t, TL.tLogo, 0.45));
    el.shot.style.transform = `translateY(${980 * (1 - outCubic(rise)) - 150 * away}px) scale(${1 - 0.14 * away})`;
    el.shot.style.opacity = Math.min(1, rise * 2.5) * (1 - away);

    const L = TL.layers;
    const p1 = prog(t, L[0], 0.5);
    el.l1.style.opacity = clamp01(p1 * 3);
    el.l1.style.transform = `translateY(${-170 * (1 - outBack(p1))}px)`;

    const p2 = prog(t, L[1], 0.38);
    el.bezel.style.opacity = clamp01(p2 * 2.5);
    el.bezel.style.transform = `scale(${1.13 - 0.13 * outBack(p2)})`;

    const p3 = prog(t, L[2], 0.45);
    el.form.style.opacity = clamp01(p3 * 2.5);
    el.form.style.transform = `translateY(${120 * (1 - outCubic(p3))}px)`;
    const n = Math.round(TYPED.length * prog(t, L[2] + 0.18, 0.6));
    if (n !== typedShown) {
      typedShown = n;
      el.typed.textContent = TYPED.slice(0, n);
    }
    el.form.classList.toggle('sent', t >= L[2] + 0.85);

    const p4 = prog(t, L[3], 0.45);
    el.snippet.style.opacity = clamp01(p4 * 3) * (1 - away);
    el.snippet.style.transform = `rotate(${-10 + 7 * outCubic(p4)}deg) scale(${0.55 + 0.45 * outBack(p4)})`;

    const p5 = prog(t, L[4], 0.4);
    el.url.style.opacity = clamp01(p5 * 2.5);
    el.url.style.transform = `translateY(${36 * (1 - outCubic(p5))}px)`;
    el.live.classList.toggle('on', t >= L[4] + 0.12);
  }

  // logo + offre
  setVis(el.end, t >= TL.tLogo);
  if (t >= TL.tLogo) {
    const pl = prog(t, TL.tLogo + 0.28, 0.55);
    el.logo.style.opacity = clamp01(pl * 2);
    const drift = 1 + 0.03 * inOutCubic(prog(t, TL.tLogo + 0.7, TL.tEnd - TL.tLogo - 0.7)); // lente avancée
    el.logo.style.transform = `scale(${(0.86 + 0.14 * outBack(pl)) * drift})`;
    const pulse = 0.5 - 0.5 * Math.cos(Math.max(0, t - TL.tLogo - 0.4) * 2.6); // le « ° » chauffe doucement
    el.deg.style.textShadow = `0 0 ${18 + 26 * pulse}px rgba(255, 70, 89, ${0.25 + 0.35 * pulse})`;
    [[el.tag, 0.72], [el.offer, 1.05], [el.site, 1.3]].forEach(([node, d]) => {
      const p = prog(t, TL.tLogo + d, 0.45);
      node.style.opacity = p;
      node.style.transform = `translateY(${22 * (1 - outCubic(p))}px)`;
    });
  }
}

// ---------- Lecture ----------
let state = 'idle'; // idle | playing | paused | ended
let t = 0;
let origin = 0;
let raf = 0;
let loopTimer = 0;

function setState(s) {
  state = s;
  body.classList.toggle('idle', s === 'idle');
  body.classList.toggle('playing', s === 'playing');
}

function tick(now) {
  if (state !== 'playing') return;
  t = (now - origin) / 1000;
  if (t >= TL.tEnd) {
    t = TL.tEnd;
    render(t);
    setState('ended');
    if (params.has('loop')) loopTimer = setTimeout(() => { reset(); play(); }, 700);
    return;
  }
  render(t);
  raf = requestAnimationFrame(tick);
}

function play() {
  if (state === 'playing') return;
  if (state === 'ended') t = 0;
  clearTimeout(loopTimer);
  setState('playing');
  sound.play(t);
  origin = performance.now() - t * 1000;
  render(t);
  raf = requestAnimationFrame(tick);
}

function pause() {
  if (state !== 'playing') return;
  cancelAnimationFrame(raf);
  sound.stop();
  setState('paused');
}

function reset() {
  cancelAnimationFrame(raf);
  clearTimeout(loopTimer);
  sound.stop();
  t = 0;
  setState('idle');
  render(0);
}

function seek(x) {
  cancelAnimationFrame(raf);
  sound.stop();
  t = Math.max(0, Math.min(TL.tEnd, x));
  setState('paused');
  render(t);
}

function toggle() {
  if (state === 'playing') pause();
  else play();
}

window.addEventListener('click', () => {
  sound.unlock(); // l’iPhone n’autorise le son qu’après un geste
  toggle();
});
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter' || k === 'p') {
    e.preventDefault();
    sound.unlock();
    toggle();
  } else if (k === 'r') {
    reset();
  } else if (k === 'm') {
    sound.setMuted(!sound.muted);
  } else if (k === 'f') {
    try {
      const r = document.fullscreenElement ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.();
      Promise.resolve(r).catch(() => {}); // refusé dans un cadre ou un vieux navigateur : sans gravité
    } catch { /* idem */ }
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

// Contrôle et captures : window.__lecture
window.__lecture = {
  duration: TL.tEnd,
  timeline: TL,
  play, pause, reset, seek,
  state: () => state,
  time: () => t,
  ready: false,
  // Bande son brute pour tools/render.mjs : échantillons float32 (44,1 kHz, mono) en base64
  async samples() {
    const d = await renderOffline(TL, 0);
    const u8 = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    let bin = '';
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(bin);
  },
  async audio() {
    const d = await renderOffline(TL);
    let peak = 0;
    const rms = [];
    const step = 22050;
    for (let i = 0; i < d.length; i += step) {
      let s = 0;
      const end = Math.min(d.length, i + step);
      for (let j = i; j < end; j++) {
        const v = d[j];
        s += v * v;
        if (Math.abs(v) > peak) peak = Math.abs(v);
      }
      rms.push(Math.round(10 * Math.log10(s / (end - i) + 1e-12) * 10) / 10);
    }
    return { peak, rmsDb: rms, samples: d.length };
  },
};

// Démarrage : polices chargées -> mesures -> image 0
document.fonts.ready.then(() => {
  fit();
  measure();
  render(0);
  stage.classList.add('ready');
  window.__lecture.ready = true;
  const at = parseFloat(params.get('t'));
  if (Number.isFinite(at)) seek(at);
  else if (params.has('auto')) setTimeout(play, 1000);
});
