/* FootStats — stockage des données sur l'appareil.
 * Tout est rangé dans le localStorage du navigateur, sous une seule clé,
 * au format JSON. Rien ne part sur Internet.
 *
 * Structure :
 * {
 *   version: 1,
 *   profil: { prenom, taille_cm, poste, club },
 *   seances: [ { id, date, type, ...mesures } ],
 *   ignorees: [ "mb-123456" ],        séances supprimées, à ne pas reprendre du micro:bit
 *   bienvenue_vue: true, videos_vues: [ "1-decouvre" ],
 *   derniereSauvegarde: "2026-12-09T10:00:00Z" | null
 * }
 */
(function () {
  const CLE = "footstats.donnees.v1";
  const CLE_SECOURS = "footstats.secours"; // copie de sécurité (données abîmées ou remplacées)

  function vide() {
    return { version: 1, profil: {}, seances: [], ignorees: [], videos_vues: [], derniereSauvegarde: null };
  }

  /* Vérifie une séance lue dans un fichier ou dans la mémoire, et répare ce qui peut l'être.
   * Les champs inconnus sont gardés (ils viennent peut-être d'une version plus récente). */
  function reparerSeance(brute) {
    if (!brute || typeof brute !== "object" || Array.isArray(brute)) return null;
    const s = Object.assign({}, brute);
    if (!/^[\w-]+$/.test(String(s.id || ""))) s.id = FS.nouvelId();
    s.id = String(s.id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s.date)) || isNaN(FS.enDate(s.date))) { s.date = FS.aujourdhui(); s.a_completer = true; }
    if (!Object.keys(FS.TYPES).includes(s.type)) s.type = "entrainement";
    for (const c of [...FS.NUMERIQUES, ...FS.ACTIONS.map(a => a.cle)]) {
      if (s[c] === undefined || s[c] === null) continue;
      const n = Number(s[c]);
      s[c] = s[c] !== "" && isFinite(n) && n >= 0 ? n : null;
    }
    for (const c of ["minutes", "frappes"]) {
      if (s[c] !== undefined) s[c] = Array.isArray(s[c]) ? s[c].map(Number).filter(n => isFinite(n) && n >= 0) : [];
    }
    for (const c of ["titre", "appris", "objectif", "pied", "ressenti", "fatigue"]) if (s[c] != null) s[c] = String(s[c]);
    return s;
  }

  function reparer(d) {
    const r = Object.assign(vide(), d);
    if (!r.profil || typeof r.profil !== "object") r.profil = {};
    for (const c of ["ignorees", "videos_vues"]) if (!Array.isArray(r[c])) r[c] = [];
    r.seances = r.seances.map(reparerSeance).filter(Boolean);
    return r;
  }

  /* Garde une copie de côté avant de remplacer des données (une seule copie, la dernière) */
  function mettreDeCote(texte) {
    try { localStorage.setItem(CLE_SECOURS, texte); return true; } catch (e) { return false; }
  }

  FS.charger = function () {
    let brut = null;
    try {
      brut = localStorage.getItem(CLE);
      if (!brut) return vide();
      const d = JSON.parse(brut);
      if (!d || !Array.isArray(d.seances)) throw new Error("liste des séances absente");
      return reparer(d);
    } catch (e) {
      console.error("Données illisibles", e);
      if (brut) { mettreDeCote(brut); FS.donneesAbimees = true; }
      return vide();
    }
  };

  FS.enregistrer = function (donnees) {
    localStorage.setItem(CLE, JSON.stringify(donnees));
  };

  FS.nouvelId = function () {
    return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };

  /* Ajoute des séances en ignorant celles déjà présentes (même id micro:bit).
   * Renvoie le nombre de séances réellement ajoutées. */
  FS.ajouterSeances = function (donnees, nouvelles) {
    const connus = new Set([...donnees.seances.map(s => s.microbit_id).filter(Boolean), ...(donnees.ignorees || [])]);
    let n = 0;
    for (const s of nouvelles) {
      if (s.microbit_id && connus.has(s.microbit_id)) continue;
      if (!s.id) s.id = FS.nouvelId();
      donnees.seances.push(s);
      if (s.microbit_id) connus.add(s.microbit_id);
      n++;
    }
    return n;
  };

  /* Télécharge un fichier. Sur téléphone/tablette, propose d'abord le menu
   * « Partager » (Enregistrer dans Fichiers, Drive, e-mail, AirDrop…).
   * Renvoie false si le joueur a fermé le menu sans rien faire. */
  FS.telecharger = async function (nomFichier, contenu, type) {
    const blob = new Blob([contenu], { type: type });
    try {
      const fichier = new File([blob], nomFichier, { type: type });
      if (navigator.canShare && navigator.canShare({ files: [fichier] }) && /Android|iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0) {
        await navigator.share({ files: [fichier], title: nomFichier });
        return true;
      }
    } catch (e) {
      if (e.name === "AbortError") return false; // l'utilisateur a fermé le menu
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomFichier;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  };

  /* Le texte complet de la sauvegarde */
  FS.texteSauvegarde = donnees => JSON.stringify(Object.assign({}, donnees, { derniereSauvegarde: new Date().toISOString() }), null, 2);

  FS.exporterJSON = function (donnees) {
    const nom = "footstats-sauvegarde-" + FS.aujourdhui() + ".json";
    return FS.telecharger(nom, FS.texteSauvegarde(donnees), "application/json");
  };

  FS.restaurerJSON = function (texte) {
    let d = null;
    try { d = JSON.parse(texte); } catch (e) { /* message ci-dessous */ }
    if (!d || !Array.isArray(d.seances)) throw new Error("Ce fichier n'est pas une sauvegarde FootStats.");
    return reparer(d);
  };

  /* À appeler juste avant de remplacer toutes les données */
  FS.garderCopie = donnees => mettreDeCote(JSON.stringify(donnees));

  FS.COLONNES_EXPORT = ["date", "type", "titre", "duree_min", "distance_km", "pas", "sprints",
    "sprint_max_s", "efforts", "sauts", "intensite_pct", "buts", "passes_d", "tirs",
    "recuperations", "minutes_jouees", "ressenti", "fatigue", "appris", "objectif", "source", "pied", "frappe_max", "frappe_moy", "nb_frappes"];

  FS.exporterCSV = function (donnees) {
    const esc = v => {
      if (v === undefined || v === null) return "";
      const t = String(v);
      return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    // Les actions ajoutées dans config.js sont exportées aussi
    const colonnes = [...FS.COLONNES_EXPORT, ...FS.ACTIONS.map(a => a.cle).filter(c => !FS.COLONNES_EXPORT.includes(c))];
    const lignes = [colonnes.join(";")];
    const triees = [...donnees.seances].sort((a, b) => a.date.localeCompare(b.date));
    for (const s of triees) {
      lignes.push(colonnes.map(c => {
        const v = FS.valeur(s, c, donnees.profil);
        return esc(typeof v === "number" ? String(Math.round(v * 10) / 10).replace(".", ",") : v);
      }).join(";"));
    }
    // Séparateur ";" et virgule décimale : s'ouvre directement dans Excel/LibreOffice en français
    FS.telecharger("footstats-seances-" + FS.aujourdhui() + ".csv", "﻿" + lignes.join("\n"), "text/csv");
  };
})();
