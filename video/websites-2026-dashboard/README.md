# Vigie : tableau de bord hospitalier animé (concept fictif)

Maquette **fictive** d’un tableau de bord d’hôpital pour la vidéo TikTok « Les sites internet en
2026 ». Verre dépoli, intro en cercle depuis le logo, pages qui se construisent en cascade (titre
lettre par lettre, cartes, chiffres qui roulent), moniteur patient en direct, graphiques au survol,
recherche rapide, thème sombre en cercle et visite automatique (`P`). L’hôpital, les patients, les
soignants et les chiffres sont imaginaires ; marque, textes, données et code sont propres à LTNS°.

- esbuild : **un seul fichier HTML** hors ligne (`dist/vigie.html`), polices et icônes incluses,
  aucune requête réseau à l’exécution.
- Mode d’emploi du tournage : `DEMO.md`.

## Construire

```bash
cd video/websites-2026-dashboard
npm install                          # esbuild, lucide (et DiceBear pour les avatars)
node build.mjs                       # → dist/vigie.html
OUT=essai.html node build.mjs        # → dist/essai.html
ONLY=equipe node build.mjs           # cette page seule, les autres remplacées par src/pages/_stub.js
LAB=1 node build.mjs                 # banc d’essai des composants → dist/lab.html
node build.mjs --watch               # reconstruit à chaque modification
node tools/shoot.mjs dist/vigie.html --page equipe --at 300,1500,3000 --out shots/eq   # captures (Playwright)
```

## Structure

| Chemin | Rôle |
|---|---|
| `src/shell/` | Coque : barre latérale, barre du haut, routeur et transitions, intro, thème, recherche rapide, menus, notifications, clavier, moteur de survol, curseur de la visite et bouclier (`cursor.js`), visite `P` (`tour.js`) |
| `src/ui/` | Briques : `h()` et icônes (`dom.js`), chorégraphie d’apparition (`reveal.js`), compteurs qui roulent (`odometer.js`), graphiques (`charts.js`), avatars, formats français (`fmt.js`) |
| `src/pages/` | Les sept pages (`dashboard`, `rendez-vous`, `patients`, `equipe`, `services`, `rapports`, `reglages`), chacune avec son CSS |
| `src/data/` | Toutes les données fictives (`hospital.js`), partagées par les pages |
| `src/lab/` | Banc d’essai des composants (`LAB=1`) |
| `tools/` | Captures (`shoot.mjs`), polices (`fonts.mjs`), génération des avatars (`avatars.mjs`) |

## Paramètres et touches

Adresse : `?intro=0` (pas d’intro), `?theme=dark|light`, `?auto=1` (visite après l’intro),
`#/<page>` (par exemple `vigie.html?intro=0#/services`).

Touches : `1`–`7` pages, `I` intro, `T` thème, `/` ou `Ctrl K` / `⌘K` recherche, `P` visite
(environ 53 s), `Échap` ferme et arrête. La visite est scriptée dans `src/shell/tour.js` ; elle
s’appuie sur `window.__vigie` et sur les cibles nommées des pages (`data-tour`, `ctx.register`).

## Licences

- Polices **Inter** et **Instrument Serif** : SIL Open Font License 1.1 (`src/fonts/OFL-*.txt`),
  notice reprise dans le fichier construit.
- Icônes **lucide** : licence ISC, notice conservée à la fin du fichier construit.
- Avatars **DiceBear « Notionists »** : CC0 (domaine public), générés en amont par
  `node tools/avatars.mjs` dans `src/ui/avatars.gen.js` ; aucun visage réel.
- Le style s’inspire d’une maquette de tableau de bord vue sur TikTok ; la marque, les textes, les
  données et le code sont originaux.

## Reste connu

- Cadences mesurées seulement dans Chromium sans carte graphique : une passe complète (pages, `P`)
  reste à faire sur l’ordinateur du tournage.
- Services : les transferts de patients en direct sont tirés au hasard, deux prises ne montrent
  pas les mêmes chiffres. Le reste de la visite est identique d’une prise à l’autre.
- Le thème choisi est retenu d’un chargement à l’autre ; la visite finit en sombre.
- Captures : une capture Playwright (`page.screenshot()`) prise pendant le cercle du thème montre un
  aplat sombre au lieu de l’ancienne page. C’est un artefact de capture des View Transitions : à
  l’écran, comme dans un enregistrement vidéo (screencast), le cercle s’ouvre normalement.
- Les info-bulles partagées ne sont pas recadrées dans la fenêtre : trop près du bord droit, une
  info-bulle peut dépasser (l’Équipe soignante ouvre la sienne vers la gauche pour l’éviter).
