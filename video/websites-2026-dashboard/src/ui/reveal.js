// Reveal choreography (SPEC §6): how every page builds in. The router calls reveal(pageEl) right
// after inserting a page; pages only follow a few conventions:
//
//   .page-head        the head; its .page-title is split into characters (the <em> word comes last,
//                     slower); every other piece of the head (.page-sub, .page-eyebrow, each child
//                     of .page-actions, anything else) fades in from +150 ms
//   .card             appears as an empty glass skeleton (opacity, scale .965, blur 6px), then its
//                     direct children cascade in (header first); [data-cascade] inside a card makes
//                     its own children cascade instead of itself
//   [data-play]       components with el.play({ delay, instant }): played when their card content
//                     (or head piece) appears, +60 ms
//   data-order="n"    changes the order of a card in the cascade (default: document order)
//   data-reveal       on a non-card block: fades in as one piece in the card cascade;
//                     data-reveal="card": treated as a card; data-reveal="none": left alone
//                     entirely (no animation, no play())
//
// Anything else outside cards (a chip row between the head and the grid...) fades in as one block.
// Blocks below the fold build in when they scroll into view. reveal() animates the individual
// properties translate / scale / opacity / filter, never `transform`.

export const REVEAL = {
  char: 22, charDur: 420, em: 35, emDur: 560, emGap: 60,
  head: 150, headStep: 70,
  card: 100, cardStep: 45,
  content: 380, contentStep: 55, item: 55,
  play: 60,
  cap: 10, // stagger index cap: long pages still settle in about 1.6 s
};

const isCard = (el) => el.classList.contains('card') || el.getAttribute('data-reveal') === 'card';
const isNone = (el) => el.getAttribute('data-reveal') === 'none';

function setDelay(el, ms) {
  el.style.setProperty('--rv-d', Math.round(ms) + 'ms');
}

function play(el, delay) {
  if (typeof el.play !== 'function' || el instanceof HTMLMediaElement) return;
  try { el.play({ delay: Math.max(0, Math.round(delay)) }); } catch (err) { console.error(err); }
}

function plays(el) {
  if (isNone(el)) return [];
  const list = el.matches('[data-play]') ? [el] : [];
  for (const p of el.querySelectorAll('[data-play]')) if (!p.closest('[data-reveal="none"]')) list.push(p);
  return list;
}

/** Split a title into words (inline-block, unbroken) of characters. Returns { chars, em }. */
export function splitTitle(title) {
  if (title._rv) return title._rv;
  const chars = [];
  const em = [];
  const walk = (node, inEm) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        // break only at ordinary spaces: no-break spaces (U+00A0, U+202F) stay inside the word
        for (const part of child.textContent.split(/([ \t\n\r]+)/)) {
          if (!part) continue;
          if (/^[ \t\n\r]+$/.test(part)) { frag.append(' '); continue; }
          const w = document.createElement('span');
          w.className = 'rv-w';
          for (const c of part) {
            const s = document.createElement('span');
            s.className = 'rv-ch';
            s.textContent = c;
            (inEm ? em : chars).push(s);
            w.append(s);
          }
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') {
        walk(child, inEm || child.tagName === 'EM');
      }
    }
  };
  walk(title, false);
  // the italic word: a subtle gradient, character by character
  em.forEach((s, j) => {
    const p = em.length > 1 ? Math.round((j / (em.length - 1)) * 100) : 0;
    s.style.color = `color-mix(in oklab, var(--serif-ink), var(--serif-ink-2) ${p}%)`;
  });
  title._rv = { chars, em };
  return title._rv;
}

// The spans stay (.rv-w words, .rv-chd characters: inline-block, no animation), so the title keeps
// the exact layout it had while animating: removing them would bring kerning back and shift the
// last letters by a few pixels on a still screen.
function unsplit(title) {
  for (const s of title.querySelectorAll('.rv-ch')) {
    s.classList.replace('rv-ch', 'rv-chd');
    s.style.removeProperty('--rv-d');
    s.style.removeProperty('--rv-dur');
  }
}

/** Children of a card that cascade in ([data-cascade] contributes its own children). */
function cascadeItems(card) {
  const out = [];
  const add = (node) => {
    for (const c of node.children) {
      if (isNone(c)) continue;
      if (c.hasAttribute('data-cascade')) add(c);
      else out.push(c);
    }
  };
  add(card);
  return out;
}

function collect(root) {
  const titles = [];
  const head = [];
  const blocks = [];
  const headWalk = (node) => {
    for (const c of node.children) {
      if (isNone(c)) continue;
      if (c.classList.contains('page-title')) titles.push(c);
      else if (c.querySelector('.page-title') || c.classList.contains('page-actions') || c.hasAttribute('data-cascade')) headWalk(c);
      else head.push(c);
    }
  };
  const walk = (node) => {
    for (const c of node.children) {
      if (isNone(c)) continue;
      if (c.classList.contains('page-head')) headWalk(c);
      else if (c.classList.contains('page-title')) titles.push(c);
      else if (isCard(c) || c.hasAttribute('data-reveal')) blocks.push(c);
      else if (c.querySelector('.card, [data-reveal], .page-head, .page-title')) walk(c);
      else blocks.push(c);
    }
  };
  walk(root);
  const indexed = blocks.map((el, i) => ({ el, order: el.dataset.order != null ? Number(el.dataset.order) : i, i }));
  indexed.sort((a, b) => a.order - b.order || a.i - b.i);
  return { titles, head, blocks: indexed.map((b) => b.el) };
}

/**
 * Play the choreography on a page (or any container) that is already in the document.
 * opts.delay: ms before t = 0; opts.scroller: the scrolling ancestor (for the lazy blocks).
 * Returns { done: Promise, cancel() }.
 */
export function reveal(root, { delay = 0, scroller = null } = {}) {
  const T = REVEAL;
  const timers = [];
  const cleanups = [];
  let io = null;
  let cancelled = false;
  let resolveDone;
  const done = new Promise((r) => (resolveDone = r));
  const later = (fn, ms) => timers.push(setTimeout(fn, Math.max(0, ms)));
  const { titles, head, blocks } = collect(root);
  let end = delay;

  // ---- title(s)
  for (const title of titles) {
    const { chars, em } = splitTitle(title);
    chars.forEach((s, i) => setDelay(s, delay + i * T.char));
    const emStart = delay + chars.length * T.char + T.emGap;
    em.forEach((s, j) => {
      setDelay(s, emStart + j * T.em);
      s.style.setProperty('--rv-dur', T.emDur + 'ms');
    });
    const tEnd = em.length ? emStart + (em.length - 1) * T.em + T.emDur : delay + chars.length * T.char + T.charDur;
    end = Math.max(end, tEnd);
    later(() => unsplit(title), tEnd + 60);
  }

  // ---- the rest of the head
  head.forEach((el, j) => {
    const t = delay + T.head + j * T.headStep;
    el.classList.add('rv-item');
    setDelay(el, t);
    for (const p of plays(el)) play(p, t + T.play);
    end = Math.max(end, t + 420);
    cleanups.push(() => { el.classList.remove('rv-item'); el.style.removeProperty('--rv-d'); });
  });

  // ---- blocks: visible ones on the timeline, the others when they scroll into view
  const sc = scroller || root.closest('[data-scroller]');
  const viewBottom = sc ? sc.getBoundingClientRect().bottom : innerHeight;
  const visible = [];
  const lazy = [];
  for (const el of blocks) (el.getBoundingClientRect().top < viewBottom + 24 ? visible : lazy).push(el);

  const runBlock = (el, tSkel, tContent) => {
    const finish = [];
    if (isCard(el)) {
      el.classList.remove('rv-hold');
      el.classList.add('rv-card');
      setDelay(el, tSkel);
      finish.push(() => { el.classList.remove('rv-card'); el.style.removeProperty('--rv-d'); });
      const items = cascadeItems(el);
      items.forEach((it, k) => {
        const t = tContent + Math.min(k, 8) * T.item;
        it.classList.add('rv-item');
        setDelay(it, t);
        for (const p of plays(it)) play(p, t + T.play);
        finish.push(() => { it.classList.remove('rv-item'); it.style.removeProperty('--rv-d'); });
        end = Math.max(end, t + 420);
      });
      end = Math.max(end, tSkel + 420);
    } else {
      el.classList.remove('rv-hold');
      el.classList.add('rv-item');
      setDelay(el, tSkel);
      for (const p of plays(el)) play(p, tSkel + T.play);
      finish.push(() => { el.classList.remove('rv-item'); el.style.removeProperty('--rv-d'); });
      end = Math.max(end, tSkel + 420);
    }
    return finish;
  };

  visible.forEach((el, j) => {
    const n = Math.min(j, T.cap);
    const tSkel = delay + T.card + n * T.cardStep + (isCard(el) ? 0 : 100);
    const tContent = delay + T.content + n * T.contentStep;
    cleanups.push(...runBlock(el, tSkel, tContent));
  });

  if (lazy.length) {
    for (const el of lazy) el.classList.add('rv-hold');
    io = new IntersectionObserver((entries) => {
      const now = performance.now();
      let k = 0;
      for (const e of entries) {
        if (!e.isIntersecting || cancelled) continue;
        io.unobserve(e.target);
        const el = e.target;
        const base = k++ * 60;
        const fin = runBlock(el, base, base + 200);
        // these finish on their own clock
        setTimeout(() => fin.forEach((f) => f()), base + 200 + 8 * T.item + 520);
        void now;
      }
    }, { root: sc || null, rootMargin: '0px 0px -6% 0px', threshold: 0 });
    for (const el of lazy) io.observe(el);
  }

  later(() => {
    cleanups.forEach((f) => f());
    cleanups.length = 0;
    resolveDone();
  }, end + 80);

  return {
    done,
    /** Stop scheduling (the page is leaving). Running CSS animations are left as they are. */
    cancel() {
      cancelled = true;
      timers.forEach(clearTimeout);
      if (io) io.disconnect();
      resolveDone();
    },
  };
}

/** Reveal one element added later (a filtered card, a drawer...): as a card or as one block. */
export function revealNode(el, { delay = 0, as } = {}) {
  const card = as ? as === 'card' : isCard(el);
  const T = REVEAL;
  const finish = [];
  if (card) {
    el.classList.add('rv-card');
    setDelay(el, delay);
    finish.push(() => el.classList.remove('rv-card'));
    cascadeItems(el).forEach((it, k) => {
      const t = delay + 160 + Math.min(k, 8) * 45;
      it.classList.add('rv-item');
      setDelay(it, t);
      for (const p of plays(it)) play(p, t + T.play);
      finish.push(() => it.classList.remove('rv-item'));
    });
  } else {
    el.classList.add('rv-item');
    setDelay(el, delay);
    for (const p of plays(el)) play(p, delay + T.play);
    finish.push(() => el.classList.remove('rv-item'));
  }
  return new Promise((r) => setTimeout(() => {
    finish.forEach((f) => f());
    r();
  }, delay + 160 + 8 * 45 + 520));
}

/** Call play() on every [data-play] inside el (e.g. play them instantly: { instant: true }). */
export function playAll(el, opts = {}) {
  for (const p of plays(el)) {
    if (typeof p.play === 'function' && !(p instanceof HTMLMediaElement)) {
      try { p.play(opts); } catch (err) { console.error(err); }
    }
  }
}
