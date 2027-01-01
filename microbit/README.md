# Mettre le programme FootStats sur le micro:bit

À faire une seule fois (et à refaire seulement si on modifie le programme).
Il faut un **micro:bit V2**, un ordinateur et le câble USB fourni.

## 1. Créer le projet dans MakeCode

1. Aller sur **https://makecode.microbit.org** et cliquer **Nouveau projet**, nom : `FootStats`.
2. En haut, passer de **Blocs** à **JavaScript**.
3. Tout effacer, puis coller le contenu du fichier [`footstats-microbit.ts`](footstats-microbit.ts).

## 2. Ajouter les deux extensions

> ⚠️ **L'étape qu'on oublie le plus.** Il faut **deux** extensions : `bluetooth` **et** `datalogger`.
> Sans `datalogger`, le code reste rouge et le programme ne peut pas être envoyé sur la carte.

1. Roue dentée ⚙️ (en haut à droite) > **Extensions**.
2. Chercher **bluetooth** et l'ajouter. Si MakeCode propose de retirer l'extension *radio*, accepter.
3. Recommencer pour **datalogger** (« Data Logger »).
4. Vérifier : dans la liste des blocs, on doit voir **Bluetooth** et **Data Logger**.

Les erreurs rouges du code disparaissent une fois les deux extensions ajoutées.

## 3. Réglage Bluetooth « sans appairage »

Roue dentée ⚙️ > **Paramètres du projet** > choisir **« No Pairing Required: Anyone can connect via Bluetooth »** > **Enregistrer**.

Sans ce réglage, le téléphone ne pourra pas se connecter simplement au micro:bit.

## 4. Télécharger sur le micro:bit

1. Brancher le micro:bit en USB.
2. Cliquer **Télécharger**. Avec Chrome ou Edge, MakeCode peut l'envoyer directement (« Connecter l'appareil »). Sinon, un fichier `.hex` est téléchargé : le glisser sur le lecteur **MICROBIT** qui apparaît dans l'explorateur de fichiers.
3. Le micro:bit affiche ✔ : c'est prêt.

> Astuce : garder le fichier `.hex` téléchargé dans ce dossier `microbit/`, pour pouvoir le remettre plus tard sans refaire les étapes.

## Utilisation sur le terrain

| Action | Ce qu'il faut faire | Ce qu'affiche le micro:bit |
|---|---|---|
| Changer de mode (hors séance) | Boutons **A+B** ensemble | **M** (match/entraînement) ou **F** (frappes) |
| Démarrer une séance | Bouton **A** | 3, 2, 1, puis ◆ pendant la séance |
| Voir les pas en cours | Bouton **B** | le nombre de pas |
| Arrêter la séance | Bouton **A** | ✔ puis le nombre de pas |
| Récupérer les séances | Appli > « Récupérer mes séances » | 🙂 quand le téléphone est connecté |

**Où le porter ?** Dans une pochette fermée au **bas du dos** (ceinture de running) ou entre les omoplates (brassière « GPS » comme les pros), toujours dans le même sens, bien serré pour qu'il ne ballotte pas. Ne jamais le porter sur le tibia ou dans une poche de short : risque de blessure en cas de choc. En match officiel, demander d'abord à l'entraîneur si c'est autorisé.

## Mode frappes (puissance de frappe)

1. Hors séance, appuyer sur **A+B** : le micro:bit affiche **F**.
2. Attacher le micro:bit sur la **face extérieure de la cheville du pied qui frappe**, au-dessus de la chaussure, dans une pochette avec bande velcro bien serrée (type porte-clé de cheville ou étui de traceur). Jamais sur le coup de pied : c'est là que le ballon arrive.
3. **A** pour démarrer la série, puis frapper (au moins 1,5 s entre deux frappes). Après chaque frappe, une barre de LED montre l'indice.
4. **A** pour arrêter : le micro:bit affiche le nombre de frappes. Dans l'appli, indiquer le pied utilisé.

**Ce que vaut cette mesure** : un **indice de 0 à 100**, utile pour se comparer à soi-même (progrès, pied droit/gauche). Ce n'est pas une vitesse de balle : le micro:bit ne mesure que jusqu'à 8 g et environ 50 fois par seconde, alors qu'un pied qui frappe dépasse largement 8 g pendant quelques millièmes de seconde. L'indice mesure donc surtout la vigueur du geste. Pour obtenir des km/h, on peut comparer l'indice à une appli radar de vitesse de balle (voir le guide développeur). Ne pas courir avec le micro:bit en mode F : les impacts de course à la cheville pourraient être comptés comme des frappes.

## Si les comptages semblent faux

Tous les seuils sont au début du programme (section « RÉGLAGES »). Voir la section
*Calibrage* de [`docs/GUIDE-DEVELOPPEUR.md`](../docs/GUIDE-DEVELOPPEUR.md#calibrage).

## Récupérer les séances sans Bluetooth (iPhone/iPad, ou en secours)

1. Brancher le micro:bit en USB sur un ordinateur.
2. Ouvrir le lecteur **MICROBIT** puis le fichier **MY_DATA.HTM**.
3. Cliquer **Download** : on obtient un fichier `.csv`.
4. Dans l'appli : Réglages > micro:bit > **Importer un fichier CSV**.

Les séances déjà présentes dans l'appli ne sont jamais importées deux fois.
