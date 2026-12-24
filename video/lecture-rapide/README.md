# Lecture rapide LTNS° : défi de lecture, vidéo TikTok

Vidéo verticale 1080 × 1920 de 36 secondes, fabriquée en HTML puis rendue en MP4, comme les autres
vidéos de `video/`. Un défi de lecture rapide (un mot à la fois, une lettre rouge de fixation, de 220 à
480 mots/min) qui débouche sur un vrai projet de LTNS° : « Un vrai site, un vrai client. », le site
de PMSB sur un téléphone (captures du site en production), puis le logo et « Devis gratuit sous
48 h ». Mode d’emploi, publication et accord du client : [DEMO.md](DEMO.md).

- Aucune bibliothèque : DOM et CSS. L’image est une fonction du temps (`render(t)`) : pause, reprise,
  retour au début et capture exacte de n’importe quel instant, vidéos du site comprises.
- Son synthétisé en Web Audio, programmé depuis la même chronologie : aucun fichier son.
- Un seul fichier HTML (polices et images du site en base64, ≈ 3,8 Mo), qui marche hors ligne depuis
  `file://`, sans aucune requête réseau.

## Construire

```bash
cd video/lecture-rapide
npm install                 # esbuild 0.28.2
node build.mjs              # → dist/lecture.html (un seul fichier)
node build.mjs --watch      # reconstruit à chaque modification de src/ (npm run watch)
node tools/render.mjs       # → dist/ltns-lecture-rapide.mp4 (1080 × 1920, 30 i/s, son à −14 LUFS) (npm run render)
```

`src/media/` (les images du site pour le téléphone) n’est pas versionné : au premier `node build.mjs`,
`tools/media.sh` le refait à partir des captures de `video/vrais-sites` (ffmpeg et ImageMagick).
Le rendu MP4 demande Playwright (celui du projet s’il est installé, sinon celui de la machine) et
ffmpeg ; il prend moins d’une minute. `KEEP=1` garde les images et le son brut dans `.frames/`.
`dist/`, `.frames/`, `src/media/` et `node_modules/` sont ignorés par git.

## Structure

| Chemin | Rôle |
|---|---|
| `src/script.js` | **Le texte et le tempo** : paliers (`SEGMENTS` : vitesse et texte), passage au noir (`REVEAL`), plans du site et leurs étiquettes (`SHOTS`), lettre rouge (`orpIndex`), durée de chaque mot, `buildTimeline()` |
| `src/main.js` | Mise à l’échelle de la scène, mesure des mots (la lettre rouge sur le repère), `render(t)`, vidéos du site (lecture calée sur la chronologie, image exacte à l’arrêt), lecture, touches, réglages d’adresse, `window.__lecture` |
| `src/media.js` | Les images du site embarquées (vidéos MP4 et WebM, premières images, bas de page) et les instants des vraies gouttes de pluie |
| `src/audio.js` | Habillage sonore Web Audio, programmé depuis la chronologie ; rendu hors ligne pour le contrôle et le MP4 |
| `src/index.html`, `src/style.css` | La scène 1080 × 1920 : question, bandeau, vitesse, téléphone et ses plans, fin |
| `src/fonts/` | EB Garamond, Space Grotesk, Inter Tight, JetBrains Mono (woff2, latin) et leurs licences OFL |
| `build.mjs`, `tools/fonts.mjs` | esbuild (IIFE minifiée, vidéos et images en base64), puis CSS et polices injectés dans `src/index.html` |
| `tools/media.sh` | Découpe et encode les captures du site de PMSB pour le téléphone (660 × 1428, 30 i/s) |
| `tools/render.mjs` | Rendu MP4 : images capturées à l’instant exact (vidéos du site comprises), son rendu hors ligne, volume mesuré puis gain fixe et limiteur |

## Le tempo

- Durée d’un mot : 60 / vitesse × facteur. Facteur 1, plus 0,8 après `.` `!` `?`, 0,35 après `,` `:`
  `;`, 1,2 après `…`, 0,3 pour un mot de 9 lettres ou plus, 0,6 pour un nombre ; le premier mot de la
  vidéo compte 1,6.
- Lettre rouge : selon le nombre de lettres du mot (ponctuation exclue), la 1re (1 lettre), la 2e (2 à
  5), la 3e (6 à 9), la 4e (10 à 13), la 5e au-delà ; jamais une apostrophe ni un trait d’union. Chaque
  mot est mesuré une fois les polices chargées et placé pour que le centre de sa lettre rouge tombe
  sur le repère.
- Passage au noir : « Un vrai site, un vrai client. » (0,32 à 0,85 s par mot). Le téléphone monte
  pendant « client. ».
- Plans du site : une étiquette par plan, à 380 mots/min ; le dernier mot reste affiché jusqu’au plan
  suivant, et chaque plan dure au moins `min` secondes (1,9, 1,9, 2,4 et 2,2). Le « ° » de « LTNS° »
  est la lettre rouge, comme dans le logo. Le logo occupe les 3,2 dernières secondes.
- Espace fine insécable : écrite `\u202F` dans le texte, affichée par une petite boîte
  (`<span class="nb">`), car aucune des polices n’a ce caractère.

## Les vidéos du site

- Deux encodages par clip : MP4 H.264 (Safari, Chrome, Edge) et WebM VP9 (Chromium sans H.264,
  dont le Chromium de Playwright qui sert au rendu). La page choisit selon `canPlayType`.
- En lecture, chaque vidéo joue d’elle-même et elle est recalée si elle s’écarte de plus de 0,15 s
  de la chronologie (au plus une fois toutes les 0,6 s). À l’arrêt (pause, `?t=`, rendu MP4), la page
  affiche l’image exacte ; `seekFrame(t)` attend qu’elle soit affichée avant la capture.
- La première image de chaque clip sert d’affiche : elle tient la place si le navigateur tarde à
  charger la vidéo (iPhone).

## Contrôle

`window.__lecture` : `duration`, `timeline`, `seek(t)`, `seekFrame(t)`, `play()`, `pause()`,
`reset()`, `state()`, `time()`, `audio()` (crête et niveau par demi-seconde de la bande son rendue
hors ligne), `samples()` (bande son brute, pour le MP4). `?t=12` affiche l’instant 12 s et s’y arrête.

Vérifié le 24 décembre 2026 dans Chromium : console vide au chargement et pendant la lecture,
60 images/s, vidéos du site à 4 ms au plus de la chronologie, image exacte à la pause, lancer, pause,
reprise, `R`, fin, `?auto=1`, `M`, `F`, affichage sur iPhone (390 × 664). MP4 : 1080 images, 36 s,
−14,0 LUFS, crête −1,4 dB, son décalé de 2 ms par rapport à la bande son d’origine, chaque image des
plans du site différente de la précédente pendant leur lecture.
