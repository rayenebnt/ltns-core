// Toutes les polices du projet en @font-face base64 (licence OFL, textes dans src/fonts/).
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const RANGE = 'unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';

export const FONTS = [
  // famille, fichier, style, graisse
  ['EB Garamond', 'eb-garamond-latin-400-normal.woff2', 'normal', '400'], // les mots du défi
  ['EB Garamond', 'eb-garamond-latin-400-italic.woff2', 'italic', '400'], // la question, la vitesse
  ['EB Garamond', 'eb-garamond-latin-500-normal.woff2', 'normal', '500'], // titres du site d’exemple
  ['Space Grotesk', 'space-grotesk-latin.woff2', 'normal', '300 700'], // logo LTNS° (police du site ltns.fr)
  ['Inter Tight', 'inter-tight-latin.woff2', 'normal', '100 900'], // textes du site d’exemple, offre
  ['JetBrains Mono', 'jetbrains-mono-latin.woff2', 'normal', '400 800'], // adresses
];

export async function fontFaces(fontDir) {
  const out = [];
  for (const [family, file, style, weight] of FONTS) {
    const b64 = (await readFile(path.join(fontDir, file))).toString('base64');
    out.push(`@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;` +
      `src:url(data:font/woff2;base64,${b64}) format('woff2');${RANGE}}`);
  }
  return out.join('');
}
