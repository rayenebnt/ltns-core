// Habillage sonore synthétisé dans la page (aucun fichier, aucune musique empruntée).
// - un tic par mot, de plus en plus serré quand la vitesse monte ;
// - une nappe grave qui monte d’un cran à chaque palier, puis une montée de souffle ;
// - au passage au noir : un impact grave, puis une note par mot (« Ton site, signé LTNS°. ») ;
// - le site qui s’assemble : un choc sourd par couche, la frappe du formulaire, une clochette « en ligne » ;
// - le logo : un accord doux jusqu’à la fin.

const VOL = 0.9;

function noiseBuffer(ctx) {
  const len = ctx.sampleRate;
  const b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 1234567;
  for (let i = 0; i < len; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    d[i] = (s / 4294967296) * 2 - 1;
  }
  return b;
}

function makeChain(ctx) {
  const gain = ctx.createGain();
  gain.gain.value = VOL;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.knee.value = 10;
  comp.ratio.value = 3;
  comp.attack.value = 0.004;
  comp.release.value = 0.2;
  gain.connect(comp);
  comp.connect(ctx.destination);
  return { input: gain, gain };
}

// Programme tous les sons à partir de l’instant `fromT` de la vidéo, joué à `at` (temps du contexte audio).
function schedule(ctx, out, TL, fromT, at, live, noise) {
  const W = (t) => at + (t - fromT); // instant vidéo -> instant audio

  const env = (when, peak, attack, decay, dest = out) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(peak, when + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, when + attack + decay);
    g.connect(dest);
    return g;
  };
  const filter = (type, freq, q = 0.7) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  };
  const noiseHit = (when, type, freq, q, peak, decay, offset = 0) => {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = filter(type, freq, q);
    src.connect(f);
    f.connect(env(when, peak, 0.0015, decay));
    src.start(when, offset % 0.9, decay + 0.05);
    live.push(src);
  };
  const tone = (when, type, f0, f1, glide, peak, attack, decay) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, when);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, when + glide);
    o.connect(env(when, peak, attack, decay));
    o.start(when);
    o.stop(when + attack + decay + 0.05);
    live.push(o);
  };
  const bell = (when, f, peak, decay) => {
    tone(when, 'sine', f, f, 0, peak, 0.004, decay);
    tone(when, 'sine', f * 2, f * 2, 0, peak * 0.3, 0.004, decay * 0.6);
    tone(when, 'sine', f * 3.01, f * 3.01, 0, peak * 0.1, 0.004, decay * 0.35);
  };
  const thock = (when, f = 160, peak = 0.5) => {
    tone(when, 'sine', f, f * 0.56, 0.12, peak, 0.004, 0.2);
    noiseHit(when, 'highpass', 2500, 0.7, 0.1, 0.012);
  };

  // 1. Un tic par mot (le défi, puis les étiquettes du site, plus discrètes)
  TL.words.forEach((w, i) => {
    if (w.t0 < fromT || w.kind === 'reveal') return;
    const seg = w.kind === 'rsvp' ? w.seg : 5;
    noiseHit(W(w.t0), 'bandpass', 2300 + seg * 260, 4, w.kind === 'rsvp' ? 0.5 : 0.3, 0.035, i * 0.173);
  });

  // 2. La nappe : une quinte grave qui monte d’un cran à chaque palier, coupée net au passage au noir
  if (fromT < TL.tFlip) {
    const segs = TL.segStarts;
    let s0 = 0;
    while (s0 + 1 < segs.length && fromT >= segs[s0 + 1].t) s0++;
    const semis = [0, 2, 4, 5, 7, 9];
    const freq = (s) => 110 * Math.pow(2, semis[s] / 12);
    const lvl = (s) => 0.055 + 0.015 * s;
    const end = W(TL.tFlip);
    const lp = filter('lowpass', 900);
    const g = ctx.createGain();
    lp.connect(g);
    g.connect(out);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(lvl(s0), at + (fromT === 0 ? 0.6 : 0.15));
    let last = s0;
    for (let s = s0 + 1; s < segs.length; s++) {
      const w = W(segs[s].t);
      if (w < at + 0.2) continue;
      g.gain.setValueAtTime(lvl(last), w);
      g.gain.linearRampToValueAtTime(lvl(s), w + 0.25);
      last = s;
    }
    g.gain.setValueAtTime(lvl(last), end - 0.04);
    g.gain.linearRampToValueAtTime(0.0001, end);
    for (const [m, type, amp] of [[1, 'triangle', 1], [1.4983, 'sine', 0.45], [2, 'sine', 0.25]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq(s0) * m, at);
      for (let s = s0 + 1; s < segs.length; s++) {
        const w = W(segs[s].t);
        if (w >= at) o.frequency.setTargetAtTime(freq(s) * m, w, 0.04);
      }
      const a = ctx.createGain();
      a.gain.value = amp;
      o.connect(a);
      a.connect(lp);
      o.start(at);
      o.stop(end + 0.05);
      live.push(o);
    }

    // montée de souffle sur la dernière seconde et demie
    const r0 = Math.max(fromT, TL.tFlip - 1.6);
    const rs = W(r0);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const bp = filter('bandpass', 500, 1.2);
    bp.frequency.setValueAtTime(500, rs);
    bp.frequency.exponentialRampToValueAtTime(5200, end);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.0001, rs);
    rg.gain.exponentialRampToValueAtTime(0.2, end - 0.01);
    rg.gain.linearRampToValueAtTime(0.0001, end + 0.01);
    src.connect(bp);
    bp.connect(rg);
    rg.connect(out);
    src.start(rs);
    src.stop(end + 0.05);
    live.push(src);
  }

  // 3. Passage au noir : impact grave + souffle étouffé
  if (fromT <= TL.tFlip) {
    const w = W(TL.tFlip);
    tone(w, 'sine', 74, 34, 0.7, 0.85, 0.006, 1.1);
    noiseHit(w, 'lowpass', 1400, 0.7, 0.35, 0.3);
  }

  // 4. Une note par mot du passage au noir (la, do dièse, mi, puis la aigu + mi)
  const notes = [220, 277.18, 329.63, 440];
  TL.words.filter((w) => w.kind === 'reveal').forEach((w, i) => {
    if (w.t0 < fromT) return;
    const last = i === notes.length - 1;
    bell(W(w.t0), notes[i], last ? 0.26 : 0.2, last ? 2.4 : 1.3);
    if (last) bell(W(w.t0), 659.25, 0.12, 2.0);
  });

  // 5. Le téléphone arrive : souffle bref
  if (fromT <= TL.tShot) {
    const w = W(TL.tShot);
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const bp = filter('bandpass', 300, 1.1);
    bp.frequency.setValueAtTime(300, w);
    bp.frequency.exponentialRampToValueAtTime(2600, w + 0.55);
    src.connect(bp);
    bp.connect(env(w, 0.3, 0.25, 0.35));
    src.start(w, 0.3, 0.7);
    live.push(src);
  }

  // 6. Les couches du site
  const L = TL.layers;
  if (L[0] >= fromT) thock(W(L[0]));
  if (L[1] >= fromT) {
    noiseHit(W(L[1]), 'highpass', 3500, 0.7, 0.22, 0.03);
    thock(W(L[1]), 120, 0.45);
  }
  if (L[2] >= fromT) thock(W(L[2]), 180, 0.4);
  for (let k = 0; k < 15; k++) {
    const t = L[2] + 0.18 + k * 0.04;
    if (t >= fromT) noiseHit(W(t), 'bandpass', 4200, 3, 0.12, 0.012, k * 0.31);
  }
  if (L[3] >= fromT) {
    tone(W(L[3]), 'sine', 480, 980, 0.08, 0.3, 0.004, 0.12);
    thock(W(L[3]), 200, 0.3);
  }
  if (L[4] + 0.12 >= fromT) {
    bell(W(L[4] + 0.12), 1318.5, 0.16, 1.8);
    bell(W(L[4] + 0.12), 1975.5, 0.07, 1.2);
  }

  // 7. Le logo : grave doux + accord tenu jusqu’à la fin
  if (fromT <= TL.tLogo) {
    const w = W(TL.tLogo);
    tone(w, 'sine', 58, 40, 0.9, 0.5, 0.01, 1.2);
    const lp = filter('lowpass', 2200);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, w);
    g.gain.linearRampToValueAtTime(0.05, w + 0.5);
    g.gain.setValueAtTime(0.05, W(TL.tEnd) - 0.3);
    g.gain.linearRampToValueAtTime(0.0001, W(TL.tEnd) + 0.5);
    lp.connect(g);
    g.connect(out);
    for (const f of [220, 277.18, 329.63, 415.3]) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.value = f;
      o.connect(lp);
      o.start(w);
      o.stop(W(TL.tEnd) + 0.6);
      live.push(o);
    }
  }
}

export function createSound(TL) {
  let ctx = null;
  let chain = null;
  let noise = null;
  let live = [];
  let muted = false;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback'; // iPhone : son même en mode silencieux
      } catch { /* facultatif */ }
      ctx = new AC();
      chain = makeChain(ctx);
      chain.gain.gain.value = muted ? 0 : VOL;
      noise = noiseBuffer(ctx);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function stop() {
    for (const n of live) {
      try { n.stop(); } catch { /* déjà arrêté */ }
    }
    live = [];
  }

  function play(fromT) {
    stop();
    const c = ensure();
    if (!c) return;
    schedule(c, chain.input, TL, fromT, c.currentTime + 0.03, live, noise);
  }

  function setMuted(m) {
    muted = m;
    if (chain) chain.gain.gain.value = m ? 0 : VOL;
  }

  return { play, stop, unlock: ensure, setMuted, get muted() { return muted; } };
}

// Rend toute la bande son hors ligne (mono, 44,1 kHz) : contrôle qualité et rendu MP4.
// `at` : instant audio de t = 0 (0 pour le MP4, où le son doit tomber pile sur l’image).
export async function renderOffline(TL, at = 0.05) {
  const sr = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil((TL.tEnd + 1.5) * sr), sr);
  const chain = makeChain(ctx);
  schedule(ctx, chain.input, TL, 0, at, [], noiseBuffer(ctx));
  const buf = await ctx.startRendering();
  return buf.getChannelData(0);
}
