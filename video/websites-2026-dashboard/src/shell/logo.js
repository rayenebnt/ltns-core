// The Vigie glyph: an almond « eye » whose middle is a heartbeat line (a lookout watching the pulse).
// Drawn with currentColor strokes on a 32 × 32 grid.
import { svg } from '../ui/dom.js';

export function logoGlyph({ className = '', stroke = 2.1 } = {}) {
  return svg('svg', { class: ('logo-glyph ' + className).trim(), viewBox: '0 0 32 32', fill: 'none',
    stroke: 'currentColor', 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    'aria-hidden': 'true' },
    // upper and lower lids, meeting in sharp corners
    svg('path', { d: 'M2.6 16C6.8 9.3 11.2 6.9 16 6.9S25.2 9.3 29.4 16C25.2 22.7 20.8 25.1 16 25.1S6.8 22.7 2.6 16Z' }),
    // the pulse, across the eye
    svg('path', { d: 'M7.4 16.2h4.1l1.7-3.6 2.9 7.9 2.6-10.4 1.9 6.1h3.9' }),
  );
}
