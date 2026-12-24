// Les images du vrai site de PMSB, embarquées dans le fichier (src/media/, préparées par tools/media.sh
// à partir des captures du site de production : coordonnées masquées ou floutées à la source).
// Vidéos en deux encodages : MP4 H.264 (Safari, Chrome, Edge) et WebM VP9 (Chromium sans H.264).
import accueilMp4 from './media/accueil.mp4';
import accueilWebm from './media/accueil.webm';
import pluieMp4 from './media/pluie.mp4';
import pluieWebm from './media/pluie.webm';
import compareMp4 from './media/compare.mp4';
import compareWebm from './media/compare.webm';
import accueil0 from './media/accueil-0.jpg';
import pluie0 from './media/pluie-0.jpg';
import compare0 from './media/compare-0.jpg';
import piedJpg from './media/pied.jpg';

export const FPS = 30;

// dur : durée de chaque clip en secondes (tools/media.sh) ; poster : sa première image
export const CLIPS = {
  accueil: { mp4: accueilMp4, webm: accueilWebm, poster: accueil0, dur: 1.6 }, // l’accueil (« PMSB », le mur de pierre), puis on défile
  pluie: { mp4: pluieMp4, webm: pluieWebm, poster: pluie0, dur: 2.0 }, // la page Étanchéité : la pluie automatique du site
  compare: { mp4: compareMp4, webm: compareWebm, poster: compare0, dur: 2.6 }, // Réalisations : la poignée passe d’AVANT à APRÈS
};

// Instants (s, dans le clip « pluie ») où tombent les vraies gouttes, journalisés pendant la capture
// (video/vrais-sites/v05-pmsb-pluie/assets/page.json) : un « plic » est posé sur chacune.
export const DROPS = [0.067, 0.4, 0.667, 0.967, 1.167, 1.333, 1.5, 1.9];

// Pied de page (780 × 2094) : « Site réalisé par LTNS », coordonnées floutées
export const PIED = piedJpg;
