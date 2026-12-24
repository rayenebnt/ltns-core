# Lecture rapide LTNS° : défi de lecture, vidéo TikTok

Vidéo verticale 1080 × 1920 de 32 secondes, fabriquée en HTML puis rendue en MP4, comme les autres
vidéos de `video/`. Un défi de lecture rapide (un mot à la fois, une lettre rouge de fixation, de 220 à
480 mots/min) qui débouche sur l’offre LTNS° : « Ton site, signé LTNS°. », un site qui s’assemble sur
un téléphone, puis le logo et « Site vitrine dès 490 € TTC ». Mode d’emploi et publication :
[DEMO.md](DEMO.md).

- Aucune bibliothèque : DOM et CSS. L’image est une fonction du temps (`render(t)`) : pause, reprise,
  retour au début et capture exacte de n’importe quel instant.
- Son synthétisé en Web Audio, programmé depuis la même chronologie : aucun fichier son.
- Un seul fichier HTML (polices en base64), qui marche hors ligne depuis `file://`, sans aucune requête
  réseau.

## Construire

```bash
cd video/lecture-rapide
npm install                 # esbuild 0.28.2
node build.mjs              # → dist/lecture.html (un seul fichier, ≈ 250 Ko)
node build.mjs --watch      # reconstruit à chaque modification de src/ (npm run watch)
node tools/render.mjs       # → dist/ltns-lecture-rapide.mp4 (1080 × 1920, 30 i/s, son à −14 LUFS) (npm run render)
```

Le rendu MP4 demande Playwright (celui du projet s’il est installé, sinon celui de la machine) et
ffmpeg ; il prend moins d’une minute. `KEEP=1` garde les images et le son brut dans `.frames/`.
`dist/`, `.frames/` et `node_modules/` sont ignorés par git.

## Structure

| Chemin | Rôle |
|---|---|
| `src/script.js` | **Le texte et le tempo** : paliers (`SEGMENTS` : vitesse et texte), passage au noir (`REVEAL`), étiquettes des couches (`LABELS`), lettre rouge (`orpIndex`), durée de chaque mot, `buildTimeline()` |
| `src/main.js` | Mise à l’échelle de la scène, mesure des mots (la lettre rouge sur le repère), `render(t)`, lecture, touches, réglages d’adresse, `window.__lecture` |
| `src/audio.js` | Habillage sonore Web Audio, programmé depuis la chronologie ; rendu hors ligne pour le contrôle et le MP4 |
| `src/index.html`, `src/style.css` | La scène 1080 × 1920 : question, bandeau, vitesse, téléphone et ses couches, fiche de résultat, fin |
| `src/fonts/` | EB Garamond, Space Grotesk, Inter Tight, JetBrains Mono (woff2, latin) et leurs licences OFL |
| `build.mjs`, `tools/fonts.mjs` | esbuild (IIFE minifiée), puis CSS et polices injectés dans `src/index.html` |
| `tools/render.mjs` | Rendu MP4 : images capturées à l’instant exact, son rendu hors ligne, volume mesuré puis gain fixe et limiteur |

## Le tempo

- Durée d’un mot : 60 / vitesse × facteur. Facteur 1, plus 0,8 après `.` `!` `?`, 0,35 après `,` `:`
  `;`, 1,2 après `…`, 0,3 pour un mot de 9 lettres ou plus, 0,6 pour un nombre ; le premier mot de la
  vidéo compte 1,6.
- Lettre rouge : selon le nombre de lettres du mot (ponctuation exclue), la 1re (1 lettre), la 2e (2 à
  5), la 3e (6 à 9), la 4e (10 à 13), la 5e au-delà ; jamais une apostrophe ni un trait d’union. Chaque
  mot est mesuré une fois les polices chargées et placé pour que le centre de sa lettre rouge tombe
  sur le repère.
- Passage au noir : « Ton », « site, », « signé », « LTNS°. » (0,42, 0,5, 0,44 et 1 s ; le « ° » en
  rouge).
- Couches du téléphone : une étiquette par couche, à 380 mots/min, la première 0,45 s après le
  passage au noir. Le site complet reste une demi-seconde, puis le logo occupe les 3,4 dernières
  secondes.
- Espace fine insécable : écrite `\u202F` dans le texte, affichée par une petite boîte
  (`<span class="nb">`), car aucune des polices n’a ce caractère.

## Contrôle

`window.__lecture` : `duration`, `timeline`, `seek(t)`, `play()`, `pause()`, `reset()`, `state()`,
`time()`, `audio()` (crête et niveau par demi-seconde de la bande son rendue hors ligne), `samples()`
(bande son brute, pour le MP4). `?t=12` affiche l’instant 12 s et s’y arrête.

Vérifié le 24 décembre 2026 dans Chromium : console vide au chargement et pendant la lecture,
60 images/s, lancer, pause, reprise, `R`, fin, `?loop=1`, `?auto=1`, `M`, `F`, affichage sur iPhone
(390 × 664). MP4 : 961 images, 32,03 s, −14,0 LUFS, crête −1,4 dB, son décalé de 2 ms par rapport à
la bande son d’origine.
