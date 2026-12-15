// Every font of the project as base64 @font-face rules (build.mjs puts them before the bundled CSS).
// Inter is the variable cut with both axes: weight 100–900 and optical size 14–32 (with
// `font-optical-sizing: auto`, the default, large titles get Inter's tighter display drawing).
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const FONTS = [
  // family, file, style, weight
  ['Inter', 'inter-latin-opsz-wght-normal.woff2', 'normal', '100 900'], // the whole interface
  ['Instrument Serif', 'instrument-serif-latin-400-italic.woff2', 'italic', '400'], // the italic word of each title
  ['Instrument Serif', 'instrument-serif-latin-400-normal.woff2', 'normal', '400'],
];

export const FONT_NOTICE = '/*! Inter (c) The Inter Project Authors; Instrument Serif (c) The Instrument Serif Project Authors. ' +
  'Both under the SIL Open Font License 1.1 (src/fonts/OFL-*.txt). */\n';

export async function fontFaces(fontDir) {
  const out = [];
  for (const [family, file, style, weight] of FONTS) {
    const b64 = (await readFile(path.join(fontDir, file))).toString('base64');
    out.push(`@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:block;` +
      `src:url(data:font/woff2;base64,${b64}) format('woff2')}`);
  }
  return out.join('');
}
