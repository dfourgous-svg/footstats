/* FootStats — stockage des données sur l'appareil.
 * Tout est rangé dans le localStorage du navigateur, sous une seule clé,
 * au format JSON. Rien ne part sur Internet.
 *
 * Structure :
 * {
 *   version: 1,
 *   profil: { prenom, taille_cm, poste, club },
 *   seances: [ { id, date, type, ...mesures } ],
 *   derniereSauvegarde: "2026-12-09T10:00:00Z" | null
 * }
 */
(function () {
  const CLE = "footstats.donnees.v1";

  function vide() {
    return { version: 1, profil: {}, seances: [], derniereSauvegarde: null };
  }

  FS.charger = function () {
    try {
      const brut = localStorage.getItem(CLE);
      if (!brut) return vide();
      const d = JSON.parse(brut);
      return Object.assign(vide(), d);
    } catch (e) {
      console.error("Données illisibles", e);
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
    const connus = new Set(donnees.seances.map(s => s.microbit_id).filter(Boolean));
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
   * « Partager » (Enregistrer dans Fichiers, Drive, e-mail, AirDrop…). */
  FS.telecharger = async function (nomFichier, contenu, type) {
    const blob = new Blob([contenu], { type: type });
    try {
      const fichier = new File([blob], nomFichier, { type: type });
      if (navigator.canShare && navigator.canShare({ files: [fichier] }) && /Android|iPhone|iPad|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 0) {
        await navigator.share({ files: [fichier], title: nomFichier });
        return;
      }
    } catch (e) {
      if (e.name === "AbortError") return; // l'utilisateur a fermé le menu
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nomFichier;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  FS.exporterJSON = function (donnees) {
    donnees.derniereSauvegarde = new Date().toISOString();
    FS.enregistrer(donnees);
    const nom = "footstats-sauvegarde-" + FS.aujourdhui() + ".json";
    FS.telecharger(nom, JSON.stringify(donnees, null, 2), "application/json");
  };

  FS.restaurerJSON = function (texte) {
    const d = JSON.parse(texte);
    if (!d || !Array.isArray(d.seances)) throw new Error("Ce fichier n'est pas une sauvegarde FootStats.");
    return Object.assign(vide(), d);
  };

  FS.COLONNES_EXPORT = ["date", "type", "titre", "duree_min", "distance_km", "pas", "sprints",
    "sprint_max_s", "efforts", "sauts", "intensite_pct", "buts", "passes_d", "tirs",
    "recuperations", "minutes_jouees", "ressenti", "fatigue", "appris", "objectif", "source"];

  FS.exporterCSV = function (donnees) {
    const esc = v => {
      if (v === undefined || v === null) return "";
      const t = String(v);
      return /[";\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    };
    const lignes = [FS.COLONNES_EXPORT.join(";")];
    const triees = [...donnees.seances].sort((a, b) => a.date.localeCompare(b.date));
    for (const s of triees) {
      lignes.push(FS.COLONNES_EXPORT.map(c => {
        const v = FS.valeur(s, c, donnees.profil);
        return esc(typeof v === "number" ? String(Math.round(v * 10) / 10).replace(".", ",") : v);
      }).join(";"));
    }
    // Séparateur ";" et virgule décimale : s'ouvre directement dans Excel/LibreOffice en français
    FS.telecharger("footstats-seances-" + FS.aujourdhui() + ".csv", "﻿" + lignes.join("\n"), "text/csv");
  };
})();
