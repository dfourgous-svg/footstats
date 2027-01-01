/* FootStats — réglages généraux.
 * Ce fichier regroupe tout ce qu'on peut avoir envie de modifier sans toucher
 * au reste du code : version, mesures affichées, coefficients de distance.
 */
window.FS = window.FS || {};

FS.VERSION = "1.3.1";

/* Nom affiché en haut de l'appli (le nom sous l'icône est dans manifest.webmanifest) */
FS.NOM_APPLI = "FootStats";

/* Ordre des blocs de l'accueil. Change l'ordre, ou enlève un nom pour cacher le bloc. */
FS.BLOCS_ACCUEIL = ["semaine", "mois", "lecons", "records"];

/* Les actions que le joueur note lui-même après une séance.
 * Une ligne = un champ dans le formulaire.
 * - cle : nom du champ enregistré (sans espace ni accent, à ne plus changer ensuite)
 * - boutons : true pour afficher − et + à côté du nombre
 * Enlever une ligne cache le champ, mais les nombres déjà notés restent gardés.
 * Pour suivre une nouvelle action dans Progrès, l'ajouter aussi à FS.MESURES. */
FS.ACTIONS = [
  { cle: "buts", nom: "Buts", boutons: true, max: 99 },
  { cle: "passes_d", nom: "Passes décisives", boutons: true, max: 99 },
  { cle: "tirs", nom: "Tirs", boutons: true, max: 999 },
  { cle: "recuperations", nom: "Ballons récupérés", boutons: true, max: 999 },
  { cle: "minutes_jouees", nom: "Minutes jouées", boutons: false, max: 600 }
];

/* Les vidéos d'explication, dans le dossier videos/.
 * La première est proposée à la première ouverture de l'appli ; toutes
 * restent disponibles dans Réglages. Liste vide = pas de vidéo.
 * id : nom court, à changer si on veut que la vidéo soit proposée à nouveau. */
FS.VIDEOS = [
  { id: "decouvre", titre: "Découvre FootStats", fichier: "videos/footstats-video.mp4", affiche: "videos/footstats-video.jpg" }
];

/* Longueur d'un pas selon l'allure, en proportion de la taille.
 * Valeurs moyennes tirées de la littérature sur la marche et la course
 * (environ 0,41 × taille en marchant, plus en courant). À ajuster si la
 * distance semble fausse (voir docs/GUIDE-DEVELOPPEUR.md, Calibrage). */
FS.FOULEE = { marche: 0.41, course: 0.65, sprint: 0.80 };
FS.TAILLE_DEFAUT_CM = 150;

/* Les mesures qu'on peut suivre dans l'onglet Progrès.
 * - cle : nom du champ (ou calcul) dans une séance, voir calculs.js
 * - agregat : "somme" (on additionne sur la période) ou "max" ou "moyenne"
 * Pour ajouter une mesure : ajouter une ligne ici, et si c'est un calcul,
 * l'ajouter dans FS.valeur() de calculs.js. */
FS.MESURES = [
  { cle: "distance_km", nom: "Distance estimée", unite: "km", agregat: "somme", decimales: 1 },
  { cle: "duree_min", nom: "Temps de jeu mesuré", unite: "min", agregat: "somme", decimales: 0 },
  { cle: "pas", nom: "Pas", unite: "pas", agregat: "somme", decimales: 0 },
  { cle: "sprints", nom: "Sprints", unite: "sprints", agregat: "somme", decimales: 0 },
  { cle: "sprint_max_s", nom: "Sprint le plus long", unite: "s", agregat: "max", decimales: 0 },
  { cle: "efforts", nom: "Efforts explosifs", unite: "efforts", agregat: "somme", decimales: 0 },
  { cle: "sauts", nom: "Sauts", unite: "sauts", agregat: "somme", decimales: 0 },
  { cle: "intensite_pct", nom: "Intensité (temps en course + sprint)", unite: "%", agregat: "moyenne", decimales: 0 },
  { cle: "sprints_par_10min", nom: "Sprints par 10 minutes", unite: "/10 min", agregat: "moyenne", decimales: 1 },
  { cle: "frappe_max", nom: "Meilleure frappe (indice)", unite: "/100", agregat: "max", decimales: 0 },
  { cle: "frappe_moy", nom: "Frappe moyenne (indice)", unite: "/100", agregat: "moyenne", decimales: 0 },
  { cle: "nb_frappes", nom: "Nombre de frappes mesurées", unite: "frappes", agregat: "somme", decimales: 0 },
  { cle: "buts", nom: "Buts", unite: "buts", agregat: "somme", decimales: 0 },
  { cle: "passes_d", nom: "Passes décisives", unite: "passes", agregat: "somme", decimales: 0 },
  { cle: "ressenti", nom: "Ressenti", unite: "/5", agregat: "moyenne", decimales: 1 },
  { cle: "nb_seances", nom: "Nombre de séances", unite: "séances", agregat: "somme", decimales: 0 }
];

FS.TYPES = { match: "Match", entrainement: "Entraînement", frappes: "Frappes" };
