# Vidéos TikTok LTNS°

Vidéos verticales 1080 × 1920 fabriquées en HTML puis rendues en MP4.
Rien ici n'est publié sur le site.

| Dossier | Contenu |
|---|---|
| `commun/` | L'avatar (`avatar.js`), les polices, le rendu (`render.mjs`), l'habillage sonore (`sfx.py`), le calage de la voix (`sync-voice.py`), la planche des poses (`preview.html`) |
| `tiktok-episode-01/` | « 3 signes que ton site fait fuir tes clients » |
| `tiktok-episode-02/` | « Site, appli ou logiciel : de quoi a besoin ton entreprise ? » |
| `tiktok-episode-03/` | « Je crée le site d'une boulangerie en 30 secondes » |
| `tiktok-episode-04/` | « Coulisses : PMSB Gestion », le logiciel d'une entreprise du bâtiment |
| `tiktok-episode-05/` | « Devine le prix » (écarté, non publié) |
| `tiktok-episode-06/` | « Tu commentes, je crée » #01 : salon de coiffure, Appeler ou Réserver ? |
| `RECHERCHE-TIKTOK.md` | La recherche sur la demande TikTok (9 octobre 2026) et ses limites |
| `SEMAINE-1.md`, `SEMAINE-1-voix.txt` | Les 7 vidéos de la semaine 1 (scripts, déroulés, légendes) et les textes à coller dans ElevenLabs |
| `PLAN-30-JOURS.md` | Diagnostic des statistiques (décrochage à 4 s) et plan 30 jours : maquettes personnalisées + 1 vidéo par semaine |
| `diagnostic/` | Les 6 premières secondes des épisodes, image par image |
| `IDEES.md` | Les idées d'épisodes, publiés et à venir |
| `RETENTION-TIKTOK.md` | Garder les spectateurs plus longtemps tout en faisant connaître LTNS° : 10 décisions, plan de test sur 4 semaines |
| `lecture-rapide/` | « Jusqu’à quelle vitesse tu peux lire ? » : défi de lecture rapide qui débouche sur un vrai site réalisé par LTNS° (PMSB, captures du site en production ; page HTML + rendu MP4 avec son) |

Chaque épisode contient son `tiktok.html` (textes, mise en scène), sa voix (`voice/01.mp3`…)
et les fichiers produits par `sync-voice.py` (`voice.mp3`, `timing.json`, `envelope.json`).

## Fabriquer un épisode

```bash
# depuis la racine du dépôt
python3 -m http.server 8765 --directory . &
python3 video/commun/sync-voice.py video/tiktok-episode-01      # après avoir déposé la voix
node video/commun/render.mjs video/tiktok-episode-01            # → video/tiktok-episode-01/ltns-tiktok-episode-01.mp4
```

Aperçu en direct : http://localhost:8765/video/tiktok-episode-01/tiktok.html
(`?audio` pour l'écouter avec la voix, `?t=12.5` pour figer un instant).
Planche des poses : http://localhost:8765/video/commun/preview.html

Il faut Playwright (`npm i -D playwright` puis `npx playwright install chromium`) et ffmpeg.

L'avatar est sans barbe par défaut ; l'épisode 01 garde la barbe d'origine
(`LTNSAvatar.defaults.beard = true` dans son `tiktok.html`).
