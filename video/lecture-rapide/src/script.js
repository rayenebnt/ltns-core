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
const REVEAL = [['Ton', 0.42], ['site,', 0.5], ['signé', 0.44], ['LTNS°.', 1.0, 4]];

// Le site qui s’assemble : une étiquette par couche (contenu réel de la formule Essentiel, src/data/formules.js).
export const LABELS = [
  'Design créé pour toi.',
  'Lisible sur téléphone.',
  'Formulaire de contact.',
  'Les bases pour Google.',
  'Première année en ligne offerte.',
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
  const tShot = t; // le bandeau monte, le téléphone arrive
  t += 0.45;

  const layers = [];
  const base = 60 / LABEL_WPM;
  LABELS.forEach((txt, li) => {
    layers.push(t);
    for (const tok of txt.split(' ')) {
      const d = base * factor(tok, false);
      words.push({ t0: t, t1: t + d, text: tok, orp: orpIndex(tok), kind: 'label', layer: li });
      t += d;
    }
  });
  const tLogo = t + 0.5; // le site complet reste visible une demi-seconde
  words.at(-1).t1 = tLogo;
  const tEnd = tLogo + 3.4;

  return { words, segStarts, tFlip, tShot, layers, tLogo, tEnd };
}
