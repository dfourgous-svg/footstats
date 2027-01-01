# Faire évoluer FootStats avec Claude

Cette appli est à toi. Tu peux changer ses couleurs, son nom, ce qu'elle affiche et ce qu'elle compte.
Pas besoin de savoir coder : tu expliques ce que tu veux à Claude, il modifie les fichiers.

**À faire avec un parent** : les comptes Claude et GitHub doivent être ceux d'un adulte.

## Avant de commencer

Dans l'appli, va dans **Réglages > Sauvegarder** et range le fichier. Comme ça, tes séances ne risquent rien.

## 1. Donner le projet à Claude

1. Garde le fichier `footstats-reprise.zip` en lieu sûr : c'est la version de départ.
2. Sur https://claude.ai, crée un **projet** appelé « FootStats ».
3. Décompresse le zip et ajoute les fichiers du dossier `footstats` au projet (les vidéos et les icônes ne sont pas nécessaires).
4. Envoie ce premier message :

> Voici FootStats, mon appli de foot avec un micro:bit. Lis d'abord CLAUDE.md, puis docs/GUIDE-DEVELOPPEUR.md.
> Je débute : explique-moi simplement ce que je peux changer, puis pose-moi une question à la fois.

Si un parent utilise **Claude Code**, il suffit de l'ouvrir dans le dossier `footstats` : il lit `CLAUDE.md` tout seul.

## 2. Demander un changement

Une demande à la fois, avec des mots simples. Par exemple :

- « Mets l'appli en bleu et blanc, comme mon club. »
- « Appelle-la Super Stats. »
- « Je veux voir ce mois-ci avant cette semaine. »
- « Ajoute un champ Dribbles réussis, et montre-le dans Progrès. »
- « Enlève le champ Ballons récupérés. »
- « Ajoute un objectif : 15 sprints par semaine, avec une barre qui se remplit. »
- « J'ai fait 5 sprints et il en compte 3. Aide-moi à régler. »

Si quelque chose ne va pas, dis ce que tu vois et envoie une capture d'écran.

## 3. Mettre la nouvelle version en ligne

L'appli actuelle est à cette adresse : https://dfourgous-svg.github.io/footstats/
Tu peux continuer à l'utiliser telle quelle. Pour avoir **ta** version modifiée, il faut ta propre page :

1. Un parent crée un compte gratuit sur https://github.com
2. Suivre « Mettre l'appli en ligne » dans `docs/GUIDE-DEVELOPPEUR.md`, ou demander à Claude : « guide-moi pour publier l'appli sur GitHub Pages ».
3. Ouvrir la nouvelle adresse sur ton téléphone, puis **Réglages > Restaurer une sauvegarde**.

⚠️ Les séances ne suivent pas toutes seules quand l'adresse change : c'est la sauvegarde qui les transporte.

Ne mets jamais le fichier de sauvegarde sur GitHub : il contient ton prénom et tes séances, et la page est publique.

## 4. Changer le programme du micro:bit

Seulement si tu veux mesurer autre chose ou corriger un réglage. Récupère d'abord tes séances, puis suis `microbit/README.md`.
N'oublie pas les **deux** extensions : `bluetooth` et `datalogger`.

## Et après ? Des idées

### 1. Déjà mesuré, sans rien changer
Pas, distance estimée, sprints, sauts, efforts explosifs, intensité, et l'indice de frappe (mode F).

### 2. Avec Claude, sans rien acheter

**Seulement dans l'appli** (le plus facile, commence par là) :
- un objectif pour la semaine, avec une barre qui se remplit ;
- de nouveaux conseils automatiques ;
- le temps passé à marcher, courir et sprinter : le micro:bit l'enregistre déjà, il reste à l'afficher.

**En changeant aussi le programme du micro:bit** (il faut le remettre sur la carte) :
- un test de réaction : il bipe, tu bouges le plus vite possible ;
- un compteur de jongles, micro:bit à la cheville ;
- la hauteur de tes sauts, estimée avec le temps en l'air ;
- le repos entre deux sprints ;
- la température (approximative : c'est celle de la puce) ;
- le bruit des supporters, avec le micro.

Tout cela reste à programmer, puis à tester sur le terrain.

### 3. Avec du matériel en plus
- une ceinture cardio Bluetooth, pour ton cœur ;
- un module GPS, pour le trajet et la vraie distance ;
- des barrières lumineuses, pour chronométrer tes sprints ;
- un deuxième micro:bit, pour comparer pied droit et pied gauche.

Demande à Claude si c'est compatible, ce que ça coûte et si ça vaut le coup **avant** d'acheter.
