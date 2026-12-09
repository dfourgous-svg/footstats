# FootStats — mode d'emploi

## Avant la séance
1. Mets le micro:bit dans sa pochette (bas du dos), bien serré.
2. Appuie sur **A** : il compte 3, 2, 1 puis affiche ◆. La séance est lancée.

## Après la séance
1. Appuie sur **A** : ✔ puis ton nombre de pas.
2. Ouvre FootStats et appuie sur **📡 Récupérer mes séances du micro:bit**. Choisis « BBC micro:bit » dans la liste.
3. Va dans **Séances**, ouvre la nouvelle séance et complète :
   - la **date** (l'appli met la date du jour par défaut) et **Match** ou **Entraînement** ;
   - tes **buts, passes décisives, tirs, ballons récupérés** ;
   - ton **ressenti**, ta **fatigue**, ce que tu as **appris** et ton **objectif** pour la prochaine fois.
4. **Enregistrer**.

Astuce : récupère tes séances le jour même, c'est plus facile de se souvenir de la date et de ses actions.

## Ce que veulent dire les mesures

| Mesure | Ce que c'est | Pour progresser |
|---|---|---|
| **Distance estimée** | Calculée avec tes pas et ta taille (à renseigner dans Réglages). C'est une estimation, pas un GPS. | Comparer d'une semaine à l'autre, pas avec les pros |
| **Sprints** | Courses très rapides d'au moins 2 secondes | Plus de sprints = plus d'appels, plus de pressing |
| **Sprint le plus long** | Durée de ton plus long sprint | Signe d'endurance de vitesse |
| **Efforts explosifs** | Accélérations très fortes : démarrages, duels, frappes, changements de direction | Signe d'engagement dans le jeu |
| **Sauts** | Têtes, duels aériens | |
| **Intensité** | Part du temps passé à courir ou sprinter | Un entraînement efficace est presque aussi intense qu'un match |
| **Pas par minute** (courbe d'une séance) | Ton activité minute après minute | Si tu baisses beaucoup en 2e mi-temps → travailler l'endurance |

## Séance de frappes
Mode **F** sur le micro:bit (boutons A+B), micro:bit à la cheville : voir `microbit/README.md`.
Chaque frappe reçoit un **indice de 0 à 100**. Compare-toi à toi-même : ta meilleure frappe, ta moyenne,
et surtout ton pied faible contre ton pied fort. Ce n'est pas une vitesse en km/h.

## Les onglets
- **Accueil** : ta semaine, ton mois, tes conseils (« leçons ») et tes records.
- **Séances** : la liste de toutes tes séances.
- **Progrès** : les graphiques semaine par semaine ou mois par mois, et la comparaison match / entraînement. Touche une barre pour voir les chiffres.
- **Réglages** : ton profil, la sauvegarde, et des séances de démo pour essayer.

## Important : la sauvegarde
Tes séances sont gardées **uniquement sur ce téléphone**. Une fois par mois, va dans
**Réglages > Sauvegarder** et range le fichier (Google Drive, e-mail aux parents…).
Pour tout récupérer sur un nouveau téléphone : **Réglages > Restaurer une sauvegarde**.

Quand tout est bien dans l'appli, tu peux faire **Réglages > Vider la mémoire du micro:bit**
(une à deux fois par saison suffit : il a de la place pour plus d'une centaine de séances).

## Sur l'iPad (ou un iPhone)
Safari ne sait pas parler au micro:bit en Bluetooth. Il faut passer par **Bluefy**, un navigateur gratuit :
1. Installer **Bluefy – Web BLE Browser** depuis l'App Store.
2. Dans Bluefy, ouvrir l'adresse de l'appli (la même que sur le téléphone).
3. Menu de Bluefy > **Ajouter aux favoris / à l'écran d'accueil** pour la retrouver facilement.
4. La première fois, autoriser Bluefy à utiliser le Bluetooth.

Ensuite tout fonctionne comme sur Android.

## Téléphone ET tablette
Chaque appareil garde **ses propres données**. Le plus simple :
- Choisir **un appareil principal** (par exemple la tablette, plus confortable pour écrire et regarder les graphiques) : c'est là qu'on récupère les séances et qu'on note buts, passes et ressenti.
- Pour copier les séances sur l'autre appareil : sur l'appareil principal **Réglages > Sauvegarder** (choisir Drive, e-mail ou AirDrop dans le menu Partager), puis sur l'autre **Réglages > Restaurer une sauvegarde**.

Bon à savoir : le micro:bit garde toutes les séances tant qu'on ne vide pas sa mémoire.
Les deux appareils peuvent donc chacun les récupérer, sans jamais les compter deux fois.

## Ça ne marche pas ?
| Problème | Solution |
|---|---|
| Le bouton « Récupérer » est grisé | Sur iPhone/iPad, ouvre l'appli dans **Bluefy**. Sinon, utilise Chrome. |
| Le micro:bit n'apparaît pas dans la liste | Vérifie qu'il est allumé (piles) et qu'il affiche ✔ ou ◆. Active le Bluetooth (et la localisation sur Android). |
| « Le micro:bit ne répond pas » | Le programme FootStats n'est peut-être pas dessus : voir `microbit/README.md`. |
| Les pas semblent faux | Porte-le toujours au même endroit, bien serré. Sinon, demande un réglage (Calibrage). |
