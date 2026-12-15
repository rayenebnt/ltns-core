# Démo Vigie : mode d’emploi

Le fichier à ouvrir : `vigie.html` (dans le projet : `dist/vigie.html`). C’est un seul fichier,
qui marche sans internet. Il n’y a pas de vidéo toute faite : tu fais la démo toi-même, en direct,
sur ton ordinateur, à la souris ou avec la visite automatique (`P`).

**Vigie est un concept fictif.** L’hôpital, les patients, les soignants et tous les chiffres sont
imaginaires : c’est un tableau de bord hospitalier imaginé par LTNS°.

## 1. Ouvrir la page

1. Copie `vigie.html` sur le Bureau.
2. Ouvre-le dans **Chrome** ou **Edge** : clic droit sur le fichier → « Ouvrir avec » → Google
   Chrome (sur Mac : Ctrl + clic). Évite Safari et Firefox : ils n’ont pas été testés.
3. Ferme les autres onglets et les applications lourdes. **Branche le chargeur.**
4. Coupe les notifications pendant le tournage, et l’éclairage nocturne (Windows) ou Night Shift
   (Mac), qui jaunit les couleurs. Luminosité au maximum.

## 2. Préparer l’écran

1. Zoom du navigateur à 100 % : `Ctrl` + `0` (Mac : `Cmd` + `0`).
2. Plein écran : `F11` sur Windows, `Ctrl` + `Cmd` + `F` sur Mac.
3. Recharge la page une fois en plein écran (`F5`, Mac : `Cmd` + `R`).
4. **L’intro se joue toute seule** : l’écran bleu nuit, le logo qui respire, puis un cercle qui
   s’ouvre et le tableau de bord qui se construit. Attends la fin sans rien toucher.
5. La fenêtre doit faire **au moins 900 px de large**. En dessous, la page affiche seulement
   « Vigie se regarde sur un ordinateur. »

Tout s’adapte à la taille de l’écran : en plein écran, la page remplit toujours la hauteur, en
16:9 comme en 16:10.

## 3. Filmer

Tout se pilote à la souris, comme un vrai logiciel. Chaque élément réagit au survol (les cartes se
soulèvent, les boutons s’éclairent, les graphiques affichent une info-bulle). Pour changer de page,
clique sur une icône de la barre de gauche : la page s’efface et la suivante se construit en
cascade (titre lettre par lettre, cartes, puis chiffres qui roulent). Bouge la souris calmement :
c’est ta vraie souris qui se voit à l’écran.

Les quatre écrans de la vidéo, dans l’ordre :

1. **Tableau de bord** (« Bon retour, Inès ») : trois chiffres clés, le **moniteur patient** en
   direct (électrocardiogramme qui défile, constantes qui bougent), l’activité de l’hôpital, le flux
   de patients et l’équipe de garde. À filmer :
   - les onglets du moniteur **RÉA-07** (rythme irrégulier, alertes orange) et **RÉA-12** (patient
     critique : lueur rouge, alarmes qui clignotent) ;
   - « Ce mois-ci » → « Ce trimestre » : tous les chiffres roulent vers leurs nouvelles valeurs ;
   - la souris qui glisse sur la courbe « Activité opérationnelle » : l’info-bulle suit les mois ;
     « Hebdo » transforme la courbe ;
   - « Prévenir l’équipe » : le bouton passe au vert « Équipe prévenue » pendant 3 secondes ;
   - un clic sur un médecin de « Équipe de garde » ouvre l’Équipe soignante avec sa carte entourée.
2. **Équipe soignante** (« Annuaire de l’équipe soignante ») : sept soignants en cartes, la
   couverture des gardes en anneau, la prochaine relève. À filmer :
   - un service dans la rangée de filtres (« Cardiologie »…) : les cartes qui partent rétrécissent,
     les autres glissent à leur place ; « Tous » les ramène ;
   - la recherche de la page : tape un nom ou un rôle, la grille se filtre en direct ;
   - la souris sur une ligne de « Couverture des gardes » (« Disponible », « Au bloc »…) : l’anneau
     et les cartes concernées restent allumés, les autres s’effacent.
3. **Services** (« Vue d’ensemble des services ») : quatre chiffres clés et six services avec leur
   taux d’occupation en anneau. À filmer :
   - « Trier » → « Occupation » : les six cartes glissent vers leur nouvelle place ;
   - la souris sur « Lits occupés » ou « Attente moyenne » : la ligne correspondante s’allume dans
     chaque carte ;
   - reste quelques secondes sur la page : des transferts de patients s’animent tout seuls (un
     petit « +1 » ou « −1 » apparaît près des lits).
4. **Rapports** (« Rapports & analyses ») : recettes et dépenses, admissions par service,
   occupation des lits en carte de chaleur, motifs de réhospitalisation, rapports récents.
   À filmer :
   - « 3 mois », « 6 mois », « 12 mois » : la courbe se resserre ou s’élargit, les totaux roulent ;
   - la souris sur la courbe, puis sur la carte de chaleur (le pic : lundi 14 h, 98 %) ;
   - la flèche de téléchargement d’un rapport récent : anneau de progression, puis coche verte.

Les trois autres pages, si tu veux les montrer :

- **Rendez-vous** : l’agenda du jour avec la ligne rouge de l’heure ; « Confirmer » fait sortir la
  demande et le compteur (et la pastille de la barre de gauche) descend.
- **Patients** : le tableau des patients, filtrable (Tous, Hospitalisés, Ambulatoire, Sortie
  prévue) et avec une recherche en direct.
- **Réglages** : les aperçus « Clair » et « Sombre » changent le thème en cercle, les interrupteurs
  des notifications basculent.

Partout : un clic sur le **logo** (en haut de la barre de gauche) rejoue l’intro ; le bouton
soleil/lune en bas de la barre passe en mode sombre, l’écran se redessine en cercle depuis le
bouton ; la cloche ouvre les notifications ; la barre de recherche en haut ouvre la recherche
rapide.

## 4. Au clavier

| Touche | Effet |
|---|---|
| `1` à `7` | Ouvre une page : 1 Tableau de bord, 2 Rendez-vous, 3 Patients, 4 Équipe soignante, 5 Services, 6 Rapports, 7 Réglages |
| `I` | Rejoue l’intro (comme un clic sur le logo) |
| `T` | Change de thème, clair ou sombre (le cercle part du bouton de thème) |
| `/` | Ouvre la recherche rapide |
| `Ctrl` + `K` (Mac : `Cmd` + `K`) | Ouvre ou ferme la recherche rapide, même depuis un champ |
| `P` | Lance la visite automatique, ou l’arrête |
| `Échap` | Ferme la recherche et les menus, et arrête la visite |

Dans la recherche rapide : tape un nom (« fon » trouve Dr Léa Fontaine), `↑` `↓` pour choisir,
`Entrée` pour ouvrir, `Échap` pour fermer. Tant qu’un champ de recherche a le curseur, les
chiffres et les lettres s’y écrivent au lieu de changer de page.

## 5. La visite automatique : `P`

Appuie sur `P` : la visite se joue seule, sans les mains, en **53 secondes environ**. Un curseur
dessiné par la page fait ce que ferait une personne (ta vraie souris est masquée pendant ce temps).
Où que tu sois, elle repart de l’intro, en thème clair, sur le tableau de bord. Dans l’ordre :

1. **L’intro** : l’écran bleu nuit, le logo qui respire, le cercle qui s’ouvre, le tableau de bord
   qui se construit.
2. **Tableau de bord** : le curseur survole « Patients actifs », passe le moniteur sur le lit
   **RÉA-07**, puis parcourt la courbe « Activité opérationnelle » (l’info-bulle suit les mois).
3. **Équipe soignante** : filtre « Cardiologie » puis « Tous », survol de la carte de Dr Hugo
   Lambert, puis de « Disponible » dans « Couverture des gardes ».
4. **Services** : « Trier » → « Occupation », les cartes glissent ; puis le curseur se pose sur
   « Attente moyenne » : la ligne « Attente » s’allume dans chaque carte.
5. **Rapports** : « 6 mois », la courbe se resserre et les totaux roulent ; le curseur parcourt
   la courbe de droite à gauche, puis la page descend un peu et il s’arrête sur le pic de la carte de
   chaleur.
6. **Final** : clic sur la recherche, le curseur tape « fon », `Entrée` : l’Équipe soignante
   s’ouvre et la carte de Dr Léa Fontaine s’entoure ; clic sur le bouton de thème, le mode sombre
   s’ouvre en cercle ; retour au tableau de bord, en sombre, et le curseur s’efface.

`P` à nouveau l’arrête ; `Échap`, un clic, une touche, la molette ou le pavé tactile l’arrêtent
aussi. La page reste où elle en est, curseur masqué, menus fermés.

Variante : avec `?auto=1` à la fin de l’adresse (partie 6), la visite démarre toute seule environ
1,5 seconde après l’intro du chargement (sans rejouer l’intro).

## 6. Ajouter un réglage à l’adresse

1. Sors du plein écran (`F11`, Mac : `Ctrl` + `Cmd` + `F`).
2. Clique dans la barre d’adresse, appuie sur `→` pour aller tout au bout.
3. Tape le réglage **collé** à `.html`, puis `Entrée` : l’adresse finit par exemple par
   `vigie.html?theme=dark`.
4. Repasse en plein écran et recharge.

| Réglage | Effet |
|---|---|
| `?intro=0` | Pas d’intro au chargement : la page se construit tout de suite |
| `?theme=dark` | Ouvre en thème sombre (`?theme=light` : en clair), pour ce chargement seulement |
| `?auto=1` | Lance la visite automatique après l’intro |

Pour deux réglages : `?theme=dark&intro=0` (un seul `?`, puis `&`). Pour ouvrir directement une
page, ajoute son nom après un `#` tout à la fin : `vigie.html?intro=0#/services`. Les noms :
`dashboard`, `rendez-vous`, `patients`, `equipe`, `services`, `rapports`, `reglages`. Pour revenir
au réglage normal : efface tout ce qui suit `.html`.

Le thème choisi avec `T` ou le bouton est retenu d’un chargement à l’autre.

## 7. Texte de la vidéo

> **Les sites internet en 2026**

Exemple de description : « Concept de tableau de bord pour un hôpital : chaque page se construit
en cascade, les chiffres roulent, le moniteur bat en direct. Hôpital fictif, concept imaginé et
codé par LTNS° (ltns.fr). #webdesign #dashboard #uidesign #siteinternet »

## 8. Rappel : c’est un concept

- Vigie n’existe pas : ni l’hôpital, ni les patients, ni les soignants, ni les chiffres.
- Dis toujours « concept » ou « hôpital fictif », à l’oral comme dans le texte de la vidéo.
- La page le dit aussi : la pastille « Concept fictif · LTNS° » dans la barre du haut, à côté de
  l’heure, et le message des boutons de démonstration : « Démonstration : Vigie est un concept
  fictif imaginé par LTNS°. »

## Dépannage

| Problème | Solution |
|---|---|
| « Vigie se regarde sur un ordinateur. » | La fenêtre fait moins de 900 px de large : agrandis-la ou passe en plein écran |
| La page s’ouvre en sombre | Le dernier thème est retenu (la visite finit en sombre) : appuie sur `T`, ou ajoute `?theme=light` |
| L’intro ne se joue pas | L’adresse contient `?intro=0` : efface-le, ou appuie sur `I` |
| La visite `P` s’est arrêtée | Un clic, une touche, la molette ou le pavé tactile l’a interrompue : appuie de nouveau sur `P`, elle repart du début |
| Une touche ne fait rien | Un champ de recherche a le curseur : clique à côté ou appuie sur `Échap` |
| L’image saccade | Chargeur branché, autres onglets fermés, accélération graphique activée dans Chrome (Paramètres → Système) |
| Textes trop grands ou trop petits | Zoom à 100 % : `Ctrl` + `0` (Mac : `Cmd` + `0`) |
