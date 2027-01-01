# Consignes pour reprendre FootStats avec Claude

Projet : appli de suivi de performances de foot pour un jeune joueur, avec un micro:bit V2.
Les utilisateurs sont un enfant et sa famille : tout (interface, code, commentaires, docs) est **en français**,
avec des mots simples.

## Principes à respecter
- **Pas de framework, pas de dépendance, pas d'étape de build.** HTML/CSS/JS simples, lisibles par un débutant.
- **Aucune donnée ne quitte l'appareil** (pas d'analytics, pas de serveur, pas de CDN). L'appli doit marcher hors ligne.
- Garder les réglages modifiables dans `js/config.js` et en tête de `microbit/footstats-microbit.ts`.
- Le format des données et le protocole Bluetooth sont décrits dans `docs/GUIDE-DEVELOPPEUR.md` :
  les mettre à jour à chaque changement, et rester compatible avec les sauvegardes existantes
  (ajouter des champs, ne jamais renommer ou supprimer sans migration dans `stockage.js`).
- **Ne jamais mettre une séance en danger** : pas de `CLEAR` vers le micro:bit sans transfert complet et enregistrement réussi.
- Échapper (`echapper()`) tout texte affiché avec `innerHTML`, même venu d'une sauvegarde.
- Téléphone d'abord : tester à 360 px de large, champs en 16 px minimum, boutons de 44 px minimum.
- Le dépôt est public : ne jamais y mettre de nom, de photo ni de sauvegarde du joueur (seule exception voulue : le prénom dans la vidéo).
- Après toute modification de l'appli : incrémenter `FS.VERSION` (`js/config.js`) et `CACHE` (`sw.js`).
- Le programme micro:bit doit rester compatible MakeCode (sous-ensemble TypeScript « Static TypeScript »).

## Comment aider le joueur et sa famille
- Ce sont des débutants : expliquer chaque étape simplement, une seule chose à la fois, sans jargon.
- Avant la première modification, leur faire faire une sauvegarde dans l'appli (Réglages > Sauvegarder).
- Montrer le résultat avant de publier. Tout ce qui arrive sur `main` est en ligne aussitôt.
- Beaucoup de demandes se règlent dans `js/config.js` : voir « Personnaliser sans toucher au reste » dans le guide développeur.
- Reprogrammer la carte seulement si c'est nécessaire, et récupérer d'abord les séances qu'elle contient.

## Pour tester
`python3 -m http.server 8000` puis http://localhost:8000, Réglages > séances de démo.

## Hypothèses encore à valider sur le terrain
- Seuils de détection (pas, sprints, efforts, sauts) : voir « Calibrage » dans le guide développeur.
- Coefficients de foulée pour la distance (`FS.FOULEE`).
- Sur iPhone et iPad (Bluefy) : Bluetooth, sauvegarde en fichier et ouverture hors ligne.
- Port du micro:bit au bas du dos ou entre les omoplates (mode M), à la cheville (mode F).
- Indice de frappe : relatif, non étalonné en km/h (capteur limité à 8 g).
