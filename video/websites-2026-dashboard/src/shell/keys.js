// Keyboard (SPEC §5.8): 1–7 pages, I intro, T theme, ⌘K / Ctrl K / « / » palette, P tour,
// Échap closes overlays and stops the tour. Letters are ignored while typing in a field.
import { NAV } from './nav.js';

const typing = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export function initKeys(api) {
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    // ⌘K / Ctrl K: the palette, from anywhere (even a field)
    if ((e.metaKey || e.ctrlKey) && !e.altKey && (k === 'k' || k === 'K')) {
      e.preventDefault();
      api.palette.toggle();
      return;
    }
    if (k === 'Escape') {
      if (api.closeOverlays()) e.preventDefault();
      if (api.tour && api.tour.running) api.tour.stop();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
    if (typing(document.activeElement)) return;
    if (k === '/') {
      e.preventDefault();
      api.openPalette();
      return;
    }
    if (/^[1-7]$/.test(k)) {
      const n = NAV[Number(k) - 1];
      if (n) {
        api.closeOverlays();
        api.navigate(n.id);
      }
      return;
    }
    switch (k.toLowerCase()) {
      case 'i':
        api.intro();
        break;
      case 't':
        api.theme.toggle();
        break;
      case 'p':
        if (api.tour && typeof api.tour.toggle === 'function') api.tour.toggle();
        else api.toast('La visite automatique n’est pas disponible dans cette version.');
        break;
      default:
    }
  });
}
