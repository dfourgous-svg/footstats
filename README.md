# FootStats ⚽

Une petite application pour suivre ses performances de foot, semaine après semaine,
avec un **micro:bit V2** porté pendant les entraînements et les matchs.

- Le **micro:bit** mesure la séance (pas, sprints, efforts explosifs, sauts, intensité) et la garde en mémoire, même éteint.
- L'**appli** (sur téléphone, tablette ou ordinateur) récupère les séances en Bluetooth, permet d'ajouter ses buts, passes et son ressenti, et affiche les progrès, les records et des conseils.
- Tout fonctionne **sans Internet et sans compte** : les données restent sur l'appareil.

## Ce qu'il y a dans ce dossier

| Dossier / fichier | À quoi ça sert |
|---|---|
| `index.html`, `css/`, `js/`, `icons/`, `manifest.webmanifest`, `sw.js` | L'application (une page web installable) |
| `microbit/` | Le programme à mettre sur le micro:bit + son mode d'emploi |
| `docs/GUIDE-UTILISATEUR.md` | Mode d'emploi pour le joueur et les parents |
| `docs/GUIDE-DEVELOPPEUR.md` | Comment le projet est construit et comment le faire évoluer |
| `docs/REPRENDRE-AVEC-CLAUDE.md` | **Commencer ici** pour modifier l'appli avec Claude |
| `CLAUDE.md` | Consignes pour reprendre le projet avec Claude (ou une autre IA) |

## Démarrage rapide

1. **micro:bit** : suivre [`microbit/README.md`](microbit/README.md) (10 minutes, une seule fois).
2. **Appli** : la mettre en ligne gratuitement (GitHub Pages, voir [guide développeur](docs/GUIDE-DEVELOPPEUR.md#mettre-lappli-en-ligne)), puis l'ouvrir sur le téléphone et « Ajouter à l'écran d'accueil ».
3. Pour essayer tout de suite sans micro:bit : ouvrir l'appli, onglet **Réglages > Ajouter des séances de démo**.

## Sur quels appareils ?

| Appareil | Bluetooth avec le micro:bit | Remarque |
|---|---|---|
| Téléphone / tablette **Android** (Chrome) | ✅ | Le plus simple |
| Ordinateur Windows, Mac, Chromebook (Chrome ou Edge) | ✅ | |
| **iPhone / iPad** | ✅ avec **Bluefy** | Safari ne gère pas le Bluetooth web : ouvrir l'appli dans le navigateur gratuit **Bluefy** (App Store). Voir le [guide utilisateur](docs/GUIDE-UTILISATEUR.md#sur-lipad-ou-un-iphone). |

Chaque appareil garde ses propres données : voir « Téléphone ET tablette » dans le guide utilisateur.

## Licence

Projet familial, libre de modification et de partage (licence MIT, voir `LICENSE`).
