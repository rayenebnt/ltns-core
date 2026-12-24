#!/usr/bin/env bash
# Prépare les images du vrai site de PMSB pour le téléphone de la vidéo (src/media/).
# Source : les captures du site de production de PMSB déjà faites pour les vidéos « vrais projets »
# (video/vrais-sites/v02-pmsb-souris et v05-pmsb-pluie : coordonnées masquées ou floutées, voir leurs README).
# Rien n'est ajouté à l'image : découpe dans le temps, mise à l'échelle, encodage.
# Deux encodages par clip : WebM VP9 (Chrome, rendu MP4) et MP4 H.264 (Safari, iPhone).
# Une image clé toutes les 15 images : la recherche image par image reste précise (le navigateur décode depuis la clé).
set -euo pipefail
cd "$(dirname "$0")/.."
V02=../vrais-sites/v02-pmsb-souris/assets
V05=../vrais-sites/v05-pmsb-pluie/assets
OUT=src/media
mkdir -p "$OUT"
clip() { # nom fichier début durée
  local name=$1 file=$2 ss=$3 t=$4
  local vf="scale=660:1428:flags=lanczos,setsar=1"
  ffmpeg -v error -y -ss "$ss" -t "$t" -i "$file" -vf "$vf" -an -r 30 \
    -c:v libvpx-vp9 -crf 38 -b:v 0 -g 15 -row-mt 1 -deadline good -cpu-used 2 "$OUT/$name.webm"
  ffmpeg -v error -y -ss "$ss" -t "$t" -i "$file" -vf "$vf" -an -r 30 \
    -c:v libx264 -preset slow -crf 26 -g 15 -pix_fmt yuv420p -profile:v high -movflags +faststart "$OUT/$name.mp4"
  ffmpeg -v error -y -i "$OUT/$name.mp4" -frames:v 1 -q:v 4 "$OUT/$name-0.jpg"   # affiche : la première image
}
clip accueil "$V02/scroll.webm"  0   1.6   # l'accueil sur téléphone (« PMSB », le mur de pierre), puis on défile
clip pluie   "$V05/page-00.webm" 0   2.0   # la page Étanchéité sur téléphone : la pluie automatique du site
clip compare "$V02/compare.webm" 0.8 2.6   # Réalisations : la poignée passe d'AVANT à APRÈS
rm -f "$OUT"/defile.*                      # ancien plan (version précédente)
convert "$V02/pied-de-page.jpg" -strip -quality 86 "$OUT/pied.jpg"   # pied de page : « Site réalisé par LTNS »
ls -l "$OUT"
