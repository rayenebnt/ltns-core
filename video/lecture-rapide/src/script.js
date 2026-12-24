// Le texte de la vidéo et son minutage.
// Règle de lecture rapide : un mot à la fois, la lettre de fixation (rouge) toujours au même endroit.
// Typographie : espace fine insécable (U+202F) avant « : », apostrophe ’, points de suspension « … ».

const NB = '\u202F';

// La vitesse affichée (mots/min) donne la durée de base d’un mot ; la ponctuation ajoute un temps de pause.
export const SEGMENTS = [
  { wpm: 220, text: 'Fixe la lettre rouge, et rien d’autre. Garde les yeux immobiles. Je vais accélérer, doucement.' },
  { wpm: 260, text: `Plus besoin de suivre les lignes${NB}: les mots arrivent tout seuls. Et tu suis, sans effort.` },
  { wpm: 310, text: `On monte d’un cran. Ton cerveau ne lit pas lettre par lettre${NB}: il reconnaît le mot entier, et devine souvent le suivant.` },
  { wpm: 360, text: `Essaie${NB}: vitrine ouverte jour et nuit, trouvée sur Google, qui t’amène des clients… Tu l’as deviné${NB}: un site internet.` },
  { wpm: 420, text: 'Tes clients, eux, jugent un site en 50 millisecondes. Avant même d’avoir lu un mot.' },
  { wpm: 480, text: 'Devine la suite…' },
];

// Le passage au noir : plus lent, pour peser chaque mot. [mot, durée en s, index de la lettre rouge]
const REVEAL = [['Un', 0.32], ['vrai', 0.36], ['site,', 0.46], ['un', 0.3], ['vrai', 0.36], ['client.', 0.85]];

// Le vrai site de PMSB (site vitrine réalisé par LTNS°), plan par plan sur le téléphone.
// Chaque étiquette dit ce que montre le plan, avec les mots du site ; `min` : durée minimale du plan
// (le dernier mot reste affiché jusqu’au plan suivant) ; `delay` : la vidéo du plan démarre après ce temps.
// `clip` : src/media/ (voir tools/media.sh).
export const SHOTS = [
  { text: 'PMSB, ravalement de façade en Île-de-France.', clip: 'accueil', min: 1.9, delay: 0.3 },
  { text: 'Sur sa page étanchéité, il pleut.', clip: 'pluie', min: 1.9 },
  { text: `Sa page réalisations${NB}: avant, après.`, clip: 'compare', min: 2.4 },
  { text: 'Site réalisé par LTNS°.', clip: 'pied', min: 2.2 },
];
const LABEL_WPM = 380;

const LEAD = /[«(“"\u202F]/;
const TRAIL = /[.,:;!?…»)”"\u202F]/;

// Lettre de fixation : 1 lettre -> 1re ; 2 à 5 -> 2e ; 6 à 9 -> 3e ; 10 à 13 -> 4e ; au-delà -> 5e.
export function orpIndex(token) {
  const c = [...token];
  let a = 0;
  while (a < c.length && LEAD.test(c[a])) a++;
  let b = c.length;
  while (b > a && TRAIL.test(c[b - 1])) b--;
  const n = b - a;
  const i = n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : 4;
  let k = Math.min(a + i, Math.max(a, b - 1));
  while (k < b - 1 && /[’'\-]/.test(c[k])) k++; // jamais une apostrophe ou un trait d’union en rouge
  return k;
}

function factor(token, first) {
  let f = first ? 1.6 : 1;
  const last = token.at(-1);
  if (last === '…') f += 1.2;
  else if (/[.!?]/.test(last)) f += 0.8;
  else if (/[,:;]/.test(last)) f += 0.35;
  const letters = token.replace(/[^\p{L}\p{N}]/gu, '');
  if (letters.length >= 9) f += 0.3;
  if (/^\d+$/.test(letters)) f += 0.6; // un nombre se lit moins vite
  return f;
}

export function buildTimeline() {
  const words = [];
  const segStarts = [];
  let t = 0;

  SEGMENTS.forEach((s, si) => {
    const base = 60 / s.wpm;
    segStarts.push({ t, wpm: s.wpm });
    s.text.split(' ').forEach((tok, i) => {
      const d = base * factor(tok, si === 0 && i === 0);
      words.push({ t0: t, t1: t + d, text: tok, orp: orpIndex(tok), kind: 'rsvp', seg: si });
      t += d;
    });
  });
  const tFlip = t;

  for (const [text, d, orp] of REVEAL) {
    words.push({ t0: t, t1: t + d, text, orp: orp ?? orpIndex(text), kind: 'reveal' });
    t += d;
  }
  const tShot = t - 0.5; // pendant « client. », le bandeau monte et le téléphone arrive
  t += 0.15;

  const layers = [];
  const base = 60 / LABEL_WPM;
  SHOTS.forEach((shot, li) => {
    const start = t;
    layers.push(t);
    for (const tok of shot.text.split(' ')) {
      const d = base * factor(tok, false);
      const orp = tok.startsWith('LTNS°') ? 4 : orpIndex(tok); // le « ° » en rouge, comme le logo
      words.push({ t0: t, t1: t + d, text: tok, orp, kind: 'label', layer: li });
      t += d;
    }
    t = Math.max(t, start + shot.min);
    words.at(-1).t1 = t;
  });
  const tLogo = t;
  const tEnd = tLogo + 3.2;

  return { words, segStarts, tFlip, tShot, layers, tLogo, tEnd };
}
