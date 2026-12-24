# Lecture rapide LTNS° : mode d’emploi

**La vidéo est prête** : `ltns-lecture-rapide.mp4` (dans le projet : `dist/ltns-lecture-rapide.mp4`),
1080 × 1920, 32 secondes, avec le son. Tu peux la publier telle quelle.

La page `lecture.html` (dans le projet : `dist/lecture.html`) est la même vidéo, jouée en direct : un
seul fichier, qui marche sans internet. Elle sert à la revoir, à la montrer sur un écran ou à la
refaire après une modification.

## Ce que c’est

Le principe des vidéos « Jusqu’à quelle vitesse tu peux lire ? » : un mot à la fois, une lettre rouge
à fixer au centre, et une vitesse qui monte, de 220 à 480 mots par minute. Le spectateur reste pour
savoir s’il tient le rythme. La chute amène à LTNS° : coupure au noir, « Ton site, signé LTNS°. », un
site qui s’assemble sur un téléphone, puis le logo et l’offre.

Rien n’est repris de la vidéo qui a servi de modèle (@blackandwhiteladefense) : ni image, ni son, ni
texte, ni couleurs. Seul le principe du défi est le même, et il circule beaucoup sur TikTok.

## Le déroulé

| Temps | À l’écran |
|---|---|
| 0 à 21 s | Fond crème. « Jusqu’à quelle vitesse tu peux lire ? », un mot à la fois, la lettre rouge sous le repère. La vitesse s’affiche dessous : 220, 260, 310, 360, 420, puis 480 mots/min |
| 21 s | Coupure au noir. Quatre mots lents : « Ton », « site, », « signé », « LTNS°. » |
| 23,5 à 28 s | Un téléphone monte et le site s’y construit, couche par couche ; chaque couche est nommée dans le bandeau : « Design créé pour toi. », « Lisible sur téléphone. », « Formulaire de contact. », « Les bases pour Google. », « Première année en ligne offerte. » |
| 28 à 32 s | Logo LTNS°, « Sites & applis sur mesure », « Site vitrine dès 490 € TTC », « ltns.fr » |

Le texte du défi, palier par palier :

> **220 mots/min** Fixe la lettre rouge, et rien d’autre. Garde les yeux immobiles. Je vais accélérer, doucement.
>
> **260** Plus besoin de suivre les lignes : les mots arrivent tout seuls. Et tu suis, sans effort.
>
> **310** On monte d’un cran. Ton cerveau ne lit pas lettre par lettre : il reconnaît le mot entier, et devine souvent le suivant.
>
> **360** Essaie : vitrine ouverte jour et nuit, trouvée sur Google, qui t’amène des clients… Tu l’as deviné : un site internet.
>
> **420** Tes clients, eux, jugent un site en 50 millisecondes. Avant même d’avoir lu un mot.
>
> **480** Devine la suite…

Le son est créé par la page, rien n’est emprunté : un tic par mot, une nappe grave qui monte à
chaque palier, un souffle qui grimpe avant la coupure, un impact grave, une note par mot du passage au
noir, un petit choc par couche du site, la frappe du formulaire, une clochette quand « En ligne »
apparaît, puis un accord doux sous le logo. Le volume est réglé comme celui des autres vidéos TikTok
(−14 LUFS).

## Publier

1. **Le son** : garde celui de la vidéo, ce sont les tics qui donnent le rythme du défi. Si tu
   ajoutes une musique TikTok, mets-la très bas (10 à 20 %). Avec un compte professionnel, TikTok ne
   propose que sa bibliothèque de musique commerciale.
2. **La couverture** : la toute première image (la question et « Fixe », avec son « i » rouge). On
   comprend le défi d’un coup d’œil.
3. **La description** (exemple) :
   « Défi lecture rapide : tu as lâché à quelle vitesse ? 220, 310, 480 ? Tes clients, eux, jugent ton
   site en 50 millisecondes. LTNS° : site vitrine dès 490 € TTC, applis sur devis. ltns.fr
   #lecturerapide #siteinternet #creationsiteweb #petiteentreprise #tpe »
4. **Le commentaire épinglé** (exemple) :
   « Les 50 millisecondes : Lindgaard et al., 2006 (revue Behaviour & Information Technology), le temps
   qu’il faut pour se faire une première impression visuelle d’une page web. Le site de la vidéo est un
   exemple, pas un client. Tu veux le tien ? ltns.fr »
5. **La mention commerciale** : active « Contenu commercial », puis « Votre marque » : la vidéo fait la
   promotion de LTNS°.
6. **Le crédit (facultatif)** : « format inspiré d’une vidéo de @blackandwhiteladefense ». Rien n’est
   repris, mais le clin d’œil est apprécié.
7. **Les commentaires** : les gens vont donner leur vitesse. Réponds avec la tienne, ou par une
   question (« Et ton site, il tient le rythme ? »).

## Rejouer la page

Ouvre `lecture.html` dans **Chrome** (Safari et Firefox n’ont pas été testés), puis touche l’écran ou
clique pour lancer. La vidéo est au centre, le fond prend sa couleur jusqu’aux bords.

| Touche | Effet |
|---|---|
| Clic, toucher, `Espace`, `Entrée` ou `P` | Lancer, mettre en pause, reprendre |
| `R` | Revenir au début |
| `M` | Couper ou remettre le son |
| `F` | Plein écran |

Réglages à ajouter à la fin de l’adresse, collés à `.html` (fichier ouvert sur l’ordinateur) :

- `?auto=1` : démarre tout seul après une seconde ;
- `?loop=1` : rejoue en boucle ;
- `?muet=1` : sans le son ;
- `?t=12` : affiche l’image à 12 secondes et s’arrête dessus (pour une capture).

Pour deux réglages, sépare-les par `&` : `lecture.html?loop=1&muet=1`.

Sur iPhone, le son ne démarre qu’après un toucher : avec `?auto=1`, la vidéo part sans le son. Si tu
n’entends rien après un toucher, désactive le mode silencieux.

Pour refaire le MP4 après une modification du texte ou du rythme : voir [README.md](README.md).

## Ce qui est vrai, ce qui est un exemple

- Le site du téléphone est un **exemple générique** : « Ton nom », « Ton métier », « Ta ville »,
  ton-nom.fr (une adresse qui ne mène à aucun site, vérifié le 24 décembre 2026). Ce n’est pas un
  client. La fiche de résultat de recherche n’a ni le logo ni les couleurs de Google.
- Les cinq couches reprennent la formule **Essentiel** de ltns.fr (490 € TTC) : design créé pour le
  client, lisible sur ordinateur et téléphone, formulaire de contact, les bases pour être trouvé sur
  Google, première année en ligne offerte. Aucune promesse de place sur Google.
- « 50 millisecondes » : Lindgaard, Fernandes, Dudek et Brown, « Attention web designers: You have
  50 milliseconds to make a good first impression! », Behaviour & Information Technology, 2006. Les
  participants jugeaient l’attrait visuel d’une page affichée 50 millisecondes, et ce jugement
  rejoignait celui qu’ils portaient avec plus de temps.
- « Ton cerveau ne lit pas lettre par lettre : il reconnaît le mot entier, et devine souvent le
  suivant » : formulation volontairement prudente. La vidéo ne parle pas de « forme des mots », une
  idée que la recherche n’a pas confirmée.
