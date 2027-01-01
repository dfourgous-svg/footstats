# FootStats — guide pour faire évoluer le projet

Ce guide s'adresse à quelqu'un qui veut modifier l'appli ou le programme micro:bit :
un parent, le joueur lui-même plus tard, ou une IA comme Claude (voir aussi `CLAUDE.md`).

## Les choix techniques, et pourquoi

| Choix | Pourquoi |
|---|---|
| **Page web installable (PWA)** en HTML/CSS/JavaScript simple | Gratuit, aucun outil à installer, pas de store, marche sur Android, ordinateur et (via Bluefy) iPhone. On modifie un fichier texte et c'est tout. |
| **Aucune bibliothèque, aucune étape de « build »** | Le code qu'on lit est le code qui tourne. Rien ne casse dans 5 ans parce qu'une dépendance a changé. |
| **Web Bluetooth + service UART du micro:bit** | Standard du micro:bit, documenté, sans appli intermédiaire. Limite : pas dans Safari (iPhone/iPad). |
| **Données dans le `localStorage` du navigateur** | Pas de serveur, pas de compte, rien de personnel sur Internet. Contrepartie : il faut faire des sauvegardes (bouton dans Réglages). |
| **Micro:bit programmé en MakeCode** (JavaScript) | L'outil officiel, gratuit, utilisé à l'école. On peut aussi voir le code en blocs. |
| **Le micro:bit calcule tout lui-même et stocke en flash** | Le téléphone reste au bord du terrain : pas besoin de connexion pendant le jeu, et rien n'est perdu si on éteint. |

**Si un jour il faut une vraie appli iPhone** : emballer ce même code avec
[Capacitor](https://capacitorjs.com) et le plugin `@capacitor-community/bluetooth-le`,
en remplaçant seulement `js/microbit.js`. Le reste de l'appli ne change pas.

## Organisation du code

```
index.html            Structure des 5 écrans (Accueil, Séances, Séance, Progrès, Réglages)
css/style.css         Apparence. Couleurs regroupées en haut (variables --...)
js/config.js          Réglages : version, mesures suivies, coefficients de foulée
js/stockage.js        Lecture/écriture des données, sauvegarde/restauration, export CSV
js/calculs.js         Dates, distance, regroupement semaine/mois, records, leçons, lecture CSV, démo
js/microbit.js        Connexion Bluetooth et protocole avec le micro:bit
js/graphiques.js      Graphiques SVG (barres et courbe), sans bibliothèque
js/app.js             Interface : navigation, affichage, boutons
sw.js                 Fonctionnement hors ligne (cache)
microbit/footstats-microbit.ts   Programme du micro:bit (MakeCode)
microbit/pxt.json     Configuration MakeCode (extensions, Bluetooth sans appairage)
```

Les fichiers JS sont chargés dans l'ordre de `index.html` et partagent un seul objet global `FS`.

## Tester sur son ordinateur

Dans le dossier du projet :

```bash
python3 -m http.server 8000
```

puis ouvrir http://localhost:8000 dans Chrome. (Le Bluetooth fonctionne aussi en `localhost`.)
Réglages > « Ajouter des séances de démo » pour avoir des données.

## Mettre l'appli en ligne

Le Bluetooth web exige une adresse en `https://`. Le plus simple et gratuit : **GitHub Pages**.

1. Créer un compte sur https://github.com, puis un dépôt (ex. `footstats`).
2. Y déposer tous les fichiers du dossier (bouton *Add file > Upload files*).
3. *Settings > Pages* : Source = *Deploy from a branch*, branche `main`, dossier `/ (root)`.
4. Après une minute, l'appli est à l'adresse `https://<compte>.github.io/footstats/`.
5. L'ouvrir sur le téléphone avec Chrome > menu ⋮ > **Ajouter à l'écran d'accueil**.

Les données restent sur le téléphone : GitHub ne contient que le code, jamais les séances.
Autres hébergeurs gratuits possibles : Netlify, Cloudflare Pages (glisser-déposer le dossier).

**Changer d'adresse** (par exemple pour passer sur le compte GitHub de la famille) : les séances sont liées
à l'adresse. Avant de changer, **Réglages > Sauvegarder** à l'ancienne adresse, puis **Restaurer** à la nouvelle.

**Après chaque modification** : augmenter le même numéro à deux endroits, `CACHE` dans `sw.js` (par exemple
`footstats-1.3.0` → `footstats-1.3.1`) et `FS.VERSION` dans `js/config.js`, sinon les téléphones peuvent garder l'ancienne version.

**Revenir en arrière** : sur GitHub, ouvrir *Commits*, choisir la dernière version qui marchait et remettre
ses fichiers (Claude sait le faire : « reviens à la version d'avant »). Augmenter quand même le numéro de version.

## Personnaliser sans toucher au reste

| Je veux… | Où |
|---|---|
| Changer le nom de l'appli | `FS.NOM_APPLI` dans `js/config.js`, et `name` / `short_name` dans `manifest.webmanifest` (icône) |
| Changer les couleurs | En haut de `css/style.css` : `--entete`, `--principal`, `--btn-fond` (clair **et** sombre) |
| Mettre le mois avant la semaine, cacher un bloc | `FS.BLOCS_ACCUEIL` dans `js/config.js` |
| Ajouter ou enlever un champ à noter | `FS.ACTIONS` dans `js/config.js` (une ligne par champ) |
| Suivre une mesure dans Progrès | `FS.MESURES` dans `js/config.js` |
| Ajouter un conseil automatique | `FS.lecons()` dans `js/calculs.js` |
| Ajouter ou changer une vidéo | fichier dans `videos/`, puis `FS.VIDEOS` dans `js/config.js` |

Les vidéos sont proposées ainsi : la première à la première ouverture, puis toutes dans Réglages.
Format conseillé : MP4 (H.264 + AAC), moins de 10 Mo. Elles ne sont pas gardées hors ligne (trop lourdes).

## Le format des données

Une séance (dans `localStorage`, clé `footstats.donnees.v1`) :

| Champ | Exemple | Origine |
|---|---|---|
| `id` | `"s…"` | appli |
| `microbit_id` | `"mb-482913"` | micro:bit (sert à ne pas importer deux fois) |
| `date`, `type`, `titre` | `"2026-12-12"`, `"match"`, `"Contre l'AS…"` | saisis |
| `duree_s`, `pas`, `pas_marche`, `pas_course`, `pas_sprint` | | micro:bit |
| `sprints`, `sprint_max_s`, `efforts`, `sauts`, `pic_mg` | | micro:bit |
| `s_repos`, `s_marche`, `s_course`, `s_sprint` | secondes dans chaque zone | micro:bit |
| `minutes` | `[95, 120, …]` pas par minute | micro:bit |
| `frappes`, `pied` | `[55, 72, 64]` indices 0-100, `"droit"` | micro:bit (mode F), saisi |
| `buts`, `passes_d`, `tirs`, `recuperations`, `minutes_jouees` | | saisis |
| `ressenti`, `fatigue` (1 à 5), `appris`, `objectif` | | saisis |
| `source` | `microbit`, `manuel`, `démo` | appli |
| `a_completer` | `true` tant que la séance récupérée n'a pas été ouverte et enregistrée | appli |

À côté de `seances` et `profil`, on trouve aussi : `ignorees` (numéros des séances supprimées, pour ne pas les
reprendre du micro:bit), `bienvenue_vue`, `videos_vues` et `derniereSauvegarde`. Ces champs manquent dans les
sauvegardes d'avant la 1.3 : `stockage.js` les ajoute et vérifie chaque séance à la lecture.
La clé `footstats.secours` garde une copie des données si elles sont illisibles, ou remplacées par une restauration.

La distance et l'intensité ne sont pas stockées : elles sont recalculées (`FS.valeur()` dans `calculs.js`).
Ainsi, corriger la taille ou les coefficients corrige aussi tout l'historique.

## Le protocole Bluetooth

Service UART du micro:bit (`6e400001-…`). Messages texte terminés par un retour à la ligne.
Le micro:bit coupe les longues lignes en paquets de 18 caractères ; l'appli les recolle.

| Sens | Message | Signification |
|---|---|---|
| appli → micro:bit | `SYNC` | « envoie toutes tes séances » |
| micro:bit → appli | `N|<nombre>|<0 ou 1>` | nombre de séances, séance en cours ou non |
| micro:bit → appli | `H|id,duree_s,pas,…,minutes,mode,frappes` | titres des colonnes |
| micro:bit → appli | `R|482913,3600,6000,…,95;120;…,M,` | une séance (même format que le CSV MY_DATA) |
| micro:bit → appli | `END` | fin |
| appli → micro:bit | `CLEAR` | vider la mémoire → réponse `CLEARED` |

L'appli compare le nombre de lignes `R|` reçues au nombre annoncé par `N|`. **Elle n'envoie `CLEAR` que si tout
est arrivé et bien enregistré**, et si aucune séance n'est en cours. Ne pas enlever cette sécurité.

Pour ajouter une mesure côté micro:bit : l'ajouter à `COLONNES` et à `valeurs` dans
`arreter()`, puis à `NUMERIQUES` dans `calculs.js`. Les anciennes séances n'auront juste pas la valeur.

## Calibrage

Les seuils du micro:bit ont été choisis d'après des valeurs typiques, **pas encore vérifiés sur le terrain**
(premier essai réel le 1er janvier 2027 : Bluetooth et comptage des pas fonctionnent ; sprints à vérifier).
Pour les vérifier :

1. **Pas** : marcher 100 pas en les comptant, séance démarrée/arrêtée. Puis courir 100 pas.
   Trop de pas comptés → monter `SEUIL_PAS_HAUT` (par 100). Pas assez → le baisser.
2. **Distance** : faire 4 tours d'un terrain de dimensions connues (ou d'une piste de 400 m),
   comparer avec la distance de l'appli, et ajuster `FS.FOULEE` dans `js/config.js`.
3. **Sprints** : faire 5 sprints de 20 m avec repos. Si le compte n'est pas 5, ajuster
   `CADENCE_SPRINT` (micro:bit) ou `DUREE_SPRINT_MIN`.
4. **Efforts / sauts** : faire 10 sauts, 10 démarrages explosifs. Ajuster `SEUIL_EFFORT`, `SEUIL_APESANTEUR`.

Astuce : pour voir les valeurs brutes, ajouter dans la boucle de mesure
`serial.writeValue("a", a)` et regarder le graphique « Afficher la console » de MakeCode, micro:bit branché en USB.

## Indice de frappe (mode F)

Après un pic > 6 g, le micro:bit additionne `(accélération − 1 g)` pendant 250 ms et divise par
`ECHELLE_FRAPPE` (borné à 100). Une frappe n'est retenue que si au moins 3 mesures dépassent 7,5 g.
Limites : capteur plafonné à 8 g et ~50 mesures/s, donc l'impact lui-même n'est pas mesuré ;
l'indice reflète la vigueur du mouvement de la jambe. Pour l'étalonner en km/h : faire 10 frappes
filmées ou mesurées avec une appli radar de vitesse de balle, noter les couples (indice, km/h)
et ajouter une conversion dans `FS.valeur()`.

## Limites connues du programme micro:bit

Rien de grave, à corriger le jour où on reprogramme la carte :
- Mémoire pleine : la séance n'est pas enregistrée et rien ne prévient. Vider la carte une à deux fois par saison.
- Le décompte 3-2-1 est compté dans la durée de la séance.
- Après une série de frappes, le bouton B affiche les pas au lieu du nombre de frappes.
- Les sprints très courts sont sans doute sous-comptés (la cadence est une moyenne sur 3 secondes).

## À vérifier à la main après une modification

1. L'appli s'ouvre, les anciennes séances sont toujours là.
2. Ajouter une séance, l'enregistrer, la rouvrir, la supprimer.
3. Réglages > Sauvegarder, puis Restaurer ce fichier.
4. Sur téléphone : rien ne dépasse à droite, le bouton retour revient à l'écran d'avant.
5. Récupérer une séance du vrai micro:bit, deux fois de suite : pas de doublon.
6. Mode avion (Android) : l'appli s'ouvre encore.

## Idées d'évolutions

- Objectifs chiffrés par semaine (ex. « 3 séances, 15 sprints ») avec barre de progression.
- Nouvelle « leçon » automatique : ajouter une règle dans `FS.lecons()` (`calculs.js`).
- Nouvelle mesure dans Progrès : une ligne dans `FS.MESURES` (`config.js`).
- Export PDF d'un bilan de fin de saison.
- Synchronisation entre deux appareils (nécessiterait un service en ligne : à réfléchir côté vie privée).
