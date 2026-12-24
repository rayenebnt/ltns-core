// Moteur de la vidéo : tout l’affichage est calculé à partir du temps t (en secondes),
// ce qui permet pause, reprise, retour au début et captures exactes (?t=12.5).
import { buildTimeline, SHOTS } from './script.js';
import { createSound, renderOffline } from './audio.js';
import { CLIPS, PIED, FPS } from './media.js';

const TL = buildTimeline();
const $ = (s) => document.querySelector(s);
const body = document.body;
const frame = $('#frame');
const stage = $('#stage');
const el = {
  q: $('.q'), band: $('#band'), word: $('#word'),
  pre: $('#word .pre'), orp: $('#word .orp'), post: $('#word .post'),
  speed: $('#speed'), wpm: $('#wpm'),
  shot: $('#shot'), piedIn: $('#pied-in'), piedImg: $('#pied-img'), trace: $('#trace'),
  end: $('#end'), logo: $('#end .logo'), deg: $('#end .logo span'), tag: $('#end .tag'), offer: $('#end .offer'), site: $('#end .site'),
};
const params = new URLSearchParams(location.search);
const sound = createSound(TL);
if (params.get('son') === '0' || params.has('muet')) sound.setMuted(true);

const BAND_UP = 400; // le bandeau remonte pour laisser la place au téléphone
const FADE = 0.12; // fondu entre deux plans du site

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

// ---------- Le vrai site : un plan par étiquette (vidéos du site, puis le pied de page) ----------
const clips = SHOTS.map((s) => ({ id: s.clip, el: $('#v-' + s.clip), src: CLIPS[s.clip], delay: s.delay || 0, cur: -1, fix: 0 }));
const pending = []; // recherches d’image en cours, attendues par seekFrame (rendu MP4)
let collecting = false;

function blobUrl(b64, type) {
  const bin = atob(b64);
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return URL.createObjectURL(new Blob([u8], { type }));
}

function loadMedia() {
  const probe = document.createElement('video');
  const h264 = !!probe.canPlayType('video/mp4; codecs="avc1.640028"');
  const jobs = clips.filter((c) => c.src).map((c) => new Promise((resolve) => {
    const v = c.el;
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.poster = c.src.poster; // première image, affichée même si le navigateur tarde à charger la vidéo
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      try { v.currentTime = 0.5 / FPS; } catch { /* pas encore prête */ }
      resolve();
    };
    v.addEventListener('loadeddata', finish, { once: true });
    v.addEventListener('error', finish, { once: true });
    setTimeout(finish, 2500); // l’iPhone peut attendre la lecture pour charger : l’affiche tient la place
    v.src = h264 ? blobUrl(c.src.mp4, 'video/mp4') : blobUrl(c.src.webm, 'video/webm');
    v.load();
  }));
  el.piedImg.src = PIED;
  jobs.push(el.piedImg.decode().catch(() => {}));
  return Promise.all(jobs);
}

// Lecture : la vidéo joue d’elle-même et on la recale si elle dérive.
// Arrêt (pause, ?t=, rendu MP4) : l’image exacte, et seekFrame() attend qu’elle soit affichée.
// `lt` : temps dans le clip (négatif avant son départ : on tient la première image).
function syncClip(c, on, lt, live) {
  const v = c.el;
  if (!on) {
    if (!v.paused) v.pause();
    return;
  }
  const n = Math.round(c.src.dur * FPS);
  if (live && lt >= 0 && lt < c.src.dur - 1 / FPS) {
    c.cur = -1;
    const now = performance.now();
    if (v.paused) {
      if (Math.abs(v.currentTime - lt) > 0.05) v.currentTime = lt;
      v.play().catch(() => {});
      c.fix = now;
    } else if (Math.abs(v.currentTime - lt) > 0.15 && now - c.fix > 600) {
      v.currentTime = lt; // recalage, au plus une fois toutes les 0,6 s (pas d’emballement sur un appareil lent)
      c.fix = now;
    }
    return;
  }
  if (!v.paused) v.pause();
  const i = Math.max(0, Math.min(n - 1, Math.floor(lt * FPS)));
  if (i === c.cur) return;
  c.cur = i;
  if (collecting) {
    const seeked = new Promise((res) => v.addEventListener('seeked', () => res(), { once: true }));
    const shown = new Promise((res) => {
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => res());
      else res();
      setTimeout(res, 1500);
    });
    pending.push(Promise.race([Promise.all([seeked, shown]), new Promise((res) => setTimeout(res, 2500))]));
  }
  v.currentTime = (i + 0.5) / FPS;
}

function shotAt(t) {
  let k = 0;
  while (k + 1 < TL.layers.length && t >= TL.layers[k + 1]) k++;
  return k;
}

// Dernier plan : le pied de page défile jusqu’en bas, puis zoom sur « Site réalisé par LTNS » et trait rouge.
// Mesures dans l’image affichée à 440 px de large (780 × 2094 → 440 × 1181).
const PIED_SCROLL = 1181.2 - 952;
const CREDIT = { x: 126.4, y: 1035.1 }; // centre de la mention
const ZOOM = 1.9;
function renderPied(lp) {
  const a = inOutCubic(prog(lp, 0, 0.7));
  const b = inOutCubic(prog(lp, 0.6, 0.7)); // le zoom part pendant la fin du défilement : mouvement continu
  const z = 1 + (ZOOM - 1) * b;
  const tx = (220 - ZOOM * CREDIT.x) * b;
  const ty = -PIED_SCROLL * a * (1 - b) + (600 - ZOOM * CREDIT.y) * b;
  el.piedIn.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.toFixed(4)})`;
  el.trace.style.transform = `scaleX(${outCubic(prog(lp, 1.35, 0.4)).toFixed(3)})`;
}

// ---------- Rendu à l’instant t ----------
let isDark = null;
let segShown = -1;

function setVis(node, on) {
  const v = on ? 'visible' : 'hidden';
  if (node.style.visibility !== v) node.style.visibility = v;
}

function render(t, live = false) {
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

  // le téléphone : le vrai site, plan par plan
  setVis(el.shot, t >= TL.tShot);
  if (t >= TL.tShot) {
    const rise = prog(t, TL.tShot + 0.05, 0.6);
    const away = inOutCubic(prog(t, TL.tLogo, 0.45));
    const shotOp = Math.min(1, rise * 2.5) * (1 - away);
    el.shot.style.transform = `translateY(${980 * (1 - outCubic(rise)) - 150 * away}px) scale(${1 - 0.14 * away})`;
    el.shot.style.opacity = shotOp;

    const k = shotAt(t);
    const fading = k > 0 && t - TL.layers[k] < FADE;
    clips.forEach((c, j) => {
      const on = j === k || (fading && j === k - 1);
      const op = j === k ? (k === 0 ? 1 : 0.02 + 0.98 * prog(t, TL.layers[k], FADE)) : on ? 1 : 0;
      c.el.style.opacity = op;
      const lt = t - TL.layers[j] - c.delay;
      if (c.src) syncClip(c, on && shotOp > 0.01, lt, live);
      else if (on) renderPied(Math.max(0, lt));
    });
  } else {
    clips.forEach((c) => c.src && !c.el.paused && c.el.pause());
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
  render(t, true);
  raf = requestAnimationFrame(tick);
}

function play() {
  if (state === 'playing') return;
  if (state === 'ended') t = 0;
  clearTimeout(loopTimer);
  setState('playing');
  sound.play(t);
  origin = performance.now() - t * 1000;
  render(t, true);
  raf = requestAnimationFrame(tick);
}

function pause() {
  if (state !== 'playing') return;
  cancelAnimationFrame(raf);
  sound.stop();
  setState('paused');
  render(t); // fige l’image exacte, vidéos comprises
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
  // seek() puis attente des images des vidéos : pour tools/render.mjs
  async seekFrame(x) {
    collecting = true;
    seek(x);
    collecting = false;
    await Promise.all(pending.splice(0));
  },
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

// Démarrage : polices et images du site chargées -> mesures -> image 0
Promise.all([document.fonts.ready, loadMedia()]).then(() => {
  fit();
  measure();
  render(0);
  stage.classList.add('ready');
  window.__lecture.ready = true;
  const at = parseFloat(params.get('t'));
  if (Number.isFinite(at)) seek(at);
  else if (params.has('auto')) setTimeout(play, 1000);
});
