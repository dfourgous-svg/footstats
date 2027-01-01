/* FootStats — calculs : dates, valeurs dérivées, regroupements par semaine
 * ou par mois, records, leçons automatiques, lecture des données micro:bit. */
(function () {
  // ---------- Dates ----------
  const MOIS_COURTS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

  FS.aujourdhui = function () {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  };

  function enDate(iso) { const [a, m, j] = iso.split("-").map(Number); return new Date(a, m - 1, j); }
  function enIso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  FS.enDate = enDate;
  FS.enIso = enIso;

  /* Lundi de la semaine d'une date (les semaines commencent le lundi) */
  FS.lundi = function (iso) {
    const d = enDate(iso);
    const decal = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - decal);
    return enIso(d);
  };

  FS.dateLisible = function (iso) {
    const d = enDate(iso);
    return d.getDate() + " " + MOIS_COURTS[d.getMonth()] + " " + d.getFullYear();
  };

  FS.cleePeriode = function (iso, periode) {
    return periode === "mois" ? iso.slice(0, 7) : FS.lundi(iso);
  };

  FS.libellePeriode = function (cle, periode) {
    if (periode === "mois") {
      const [a, m] = cle.split("-").map(Number);
      return MOIS_COURTS[m - 1] + " " + String(a).slice(2);
    }
    const d = enDate(cle);
    return d.getDate() + " " + MOIS_COURTS[d.getMonth()];
  };

  /* Liste continue des périodes entre deux dates (pour ne pas sauter les semaines vides) */
  FS.periodesEntre = function (debutIso, finIso, periode) {
    const res = [];
    if (periode === "mois") {
      let [a, m] = debutIso.slice(0, 7).split("-").map(Number);
      const fin = finIso.slice(0, 7);
      while (true) {
        const c = a + "-" + String(m).padStart(2, "0");
        res.push(c);
        if (c >= fin) break;
        m++; if (m > 12) { m = 1; a++; }
      }
    } else {
      const d = enDate(FS.lundi(debutIso));
      const fin = FS.lundi(finIso);
      while (enIso(d) <= fin) { res.push(enIso(d)); d.setDate(d.getDate() + 7); }
    }
    return res;
  };

  // ---------- Valeurs d'une séance ----------
  FS.distanceKm = function (s, profil) {
    const taille = (profil && Number(profil.taille_cm)) || FS.TAILLE_DEFAUT_CM;
    const m = taille / 100;
    let metres;
    if (s.type === "frappes") return null; // micro:bit à la cheville : les pas n'y veulent rien dire
    if (s.pas_marche != null || s.pas_course != null || s.pas_sprint != null) {
      metres = (s.pas_marche || 0) * FS.FOULEE.marche * m +
               (s.pas_course || 0) * FS.FOULEE.course * m +
               (s.pas_sprint || 0) * FS.FOULEE.sprint * m;
      // Si le nombre de pas a été corrigé à la main, la distance suit
      const mesures = (s.pas_marche || 0) + (s.pas_course || 0) + (s.pas_sprint || 0);
      if (s.pas != null && mesures > 0) metres *= s.pas / mesures;
    } else if (s.pas != null) {
      metres = s.pas * 0.55 * m; // séance saisie à la main : foulée moyenne
    } else return null;
    return metres / 1000;
  };

  /* Renvoie la valeur d'une mesure pour une séance (champ stocké ou calcul) */
  const PAS_EN_FRAPPES = ["pas", "sprints", "sprint_max_s", "efforts", "sauts", "intensite_pct", "sprints_par_10min"];
  FS.valeur = function (s, cle, profil) {
    // Séance de frappes : micro:bit à la cheville, ces mesures-là ne sont pas comparables
    if (s.type === "frappes" && PAS_EN_FRAPPES.includes(cle)) return null;
    switch (cle) {
      case "distance_km": return FS.distanceKm(s, profil);
      case "duree_min": return s.duree_s != null ? s.duree_s / 60 : null;
      case "intensite_pct": {
        const tot = (s.s_repos || 0) + (s.s_marche || 0) + (s.s_course || 0) + (s.s_sprint || 0);
        return tot > 0 ? 100 * ((s.s_course || 0) + (s.s_sprint || 0)) / tot : null;
      }
      case "sprints_par_10min":
        return s.duree_s > 0 && s.sprints != null ? s.sprints / (s.duree_s / 600) : null;
      case "nb_seances": return 1;
      case "frappe_max": return Array.isArray(s.frappes) && s.frappes.length ? Math.max(...s.frappes) : null;
      case "frappe_moy": return Array.isArray(s.frappes) && s.frappes.length ? s.frappes.reduce((a, b) => a + b, 0) / s.frappes.length : null;
      case "nb_frappes": return Array.isArray(s.frappes) && s.frappes.length ? s.frappes.length : null;
      case "ressenti": case "fatigue":
        return s[cle] ? Number(s[cle]) : null;
      default: {
        const v = s[cle];
        return v === undefined || v === "" ? null : v;
      }
    }
  };

  FS.mesure = cle => FS.MESURES.find(m => m.cle === cle);

  FS.formater = function (v, decimales) {
    if (v === null || v === undefined || isNaN(v)) return "—";
    return Number(v).toLocaleString("fr-FR", { maximumFractionDigits: decimales || 0, minimumFractionDigits: decimales || 0 });
  };

  /* Combine plusieurs valeurs selon l'agrégat de la mesure */
  function agreger(valeurs, agregat) {
    const v = valeurs.filter(x => x !== null && x !== undefined && !isNaN(x));
    if (!v.length) return null;
    if (agregat === "max") return Math.max(...v);
    if (agregat === "moyenne") return v.reduce((a, b) => a + b, 0) / v.length;
    return v.reduce((a, b) => a + b, 0);
  }
  FS.agreger = agreger;

  /* Séries par période : { cles: [...], series: { match: [...], entrainement: [...] } } */
  FS.serieParPeriode = function (seances, cle, periode, profil, nbMax) {
    const m = FS.mesure(cle);
    if (!seances.length) return { cles: [], parType: { match: [], entrainement: [], frappes: [] }, total: [] };
    const dates = seances.map(s => s.date).sort();
    let cles = FS.periodesEntre(dates[0], FS.aujourdhui(), periode);
    if (nbMax && cles.length > nbMax) cles = cles.slice(-nbMax);
    const parType = { match: [], entrainement: [], frappes: [] };
    const total = [];
    for (const c of cles) {
      const dans = seances.filter(s => FS.cleePeriode(s.date, periode) === c);
      for (const t of ["match", "entrainement", "frappes"]) {
        parType[t].push(agreger(dans.filter(s => s.type === t).map(s => FS.valeur(s, cle, profil)), m.agregat));
      }
      total.push(agreger(dans.map(s => FS.valeur(s, cle, profil)), m.agregat));
    }
    return { cles, parType, total };
  };

  /* Résumé d'un ensemble de séances (tuiles de l'accueil) */
  FS.resume = function (seances, profil) {
    return {
      nb: seances.length,
      matchs: seances.filter(s => s.type === "match").length,
      distance: agreger(seances.map(s => FS.distanceKm(s, profil)), "somme"),
      sprints: agreger(seances.map(s => FS.valeur(s, "sprints")), "somme"),
      buts: agreger(seances.map(s => s.buts), "somme"),
      minutes: agreger(seances.map(s => s.duree_s != null ? s.duree_s / 60 : null), "somme")
    };
  };

  FS.records = function (seances, profil) {
    const defs = [
      { cle: "distance_km", nom: "Plus grande distance", dec: 1, unite: "km" },
      { cle: "sprints", nom: "Plus de sprints", dec: 0, unite: "" },
      { cle: "sprint_max_s", nom: "Sprint le plus long", dec: 0, unite: "s" },
      { cle: "efforts", nom: "Plus d'efforts explosifs", dec: 0, unite: "" },
      { cle: "buts", nom: "Plus de buts en un match", dec: 0, unite: "", type: "match" },
      { cle: "frappe_max", nom: "Frappe la plus puissante", dec: 0, unite: "/100" }
    ];
    return defs.map(d => {
      let best = null;
      for (const s of seances) {
        if (d.type && s.type !== d.type) continue;
        const v = FS.valeur(s, d.cle, profil);
        if (v != null && v > 0 && (!best || v > best.v)) best = { v, s };
      }
      return Object.assign({}, d, best ? { valeur: best.v, seance: best.s } : {});
    }).filter(r => r.seance);
  };

  // ---------- Leçons automatiques ----------
  /* Chaque règle regarde les données et, si elle a quelque chose à dire,
   * renvoie un petit conseil. Pour ajouter une règle : ajouter un bloc ici. */
  FS.lecons = function (seances, profil) {
    const L = [];
    if (!seances.length) {
      return [{ icone: "👋", texte: "Pas encore de séance. Fais ta première séance avec le micro:bit (bouton A pour démarrer, A pour arrêter), puis récupère-la ici." }];
    }
    const auj = FS.aujourdhui();
    const ilYa = n => { const d = enDate(auj); d.setDate(d.getDate() - n); return enIso(d); };
    const entre = (a, b) => seances.filter(s => s.date > a && s.date <= b);
    const moy = arr => { const v = arr.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

    // 1. Volume de la semaine par rapport aux 4 précédentes
    const sem = FS.resume(entre(ilYa(7), auj), profil).distance;
    // On ne compare qu'avec les semaines où le joueur utilisait déjà l'appli, et s'il y en a au moins 3
    const premiere = seances.filter(s => s.type !== "frappes").map(s => s.date).sort()[0] || auj;
    const avant = [1, 2, 3, 4].filter(k => premiere <= ilYa(7 * k + 6)).map(k => FS.resume(entre(ilYa(7 * (k + 1)), ilYa(7 * k)), profil).distance || 0);
    const moyAvant = moy(avant);
    if (sem && avant.length >= 3 && moyAvant > 0) {
      const r = sem / moyAvant;
      if (r > 1.3) L.push({ icone: "⚠️", texte: `Tu as couru ${Math.round((r - 1) * 100)} % de plus que d'habitude ces 7 derniers jours. Super, mais pense à bien récupérer (sommeil, eau, étirements) pour éviter les blessures.` });
      else if (r < 0.7) L.push({ icone: "📉", texte: `7 derniers jours plus calmes que d'habitude (${FS.formater(sem, 1)} km contre ${FS.formater(moyAvant, 1)} km par semaine en moyenne). Normal après un gros effort ou une blessure. Sinon, une séance de plus ?` });
      else L.push({ icone: "✅", texte: `Ta charge est régulière (${FS.formater(sem, 1)} km sur les 7 derniers jours). La régularité, c'est ce qui fait progresser.` });
    }

    // 2. Sprints par 10 min : 4 dernières semaines contre les 4 d'avant
    const recent = moy(entre(ilYa(28), auj).map(s => FS.valeur(s, "sprints_par_10min")));
    const ancien = moy(entre(ilYa(56), ilYa(28)).map(s => FS.valeur(s, "sprints_par_10min")));
    if (recent != null && ancien) {
      const d = (recent - ancien) / ancien;
      if (d > 0.1) L.push({ icone: "🚀", texte: `Tu sprintes plus souvent qu'il y a un mois (+${Math.round(d * 100)} %). Ton explosivité progresse !` });
      else if (d < -0.1) L.push({ icone: "🏃", texte: `Tu sprintes un peu moins souvent qu'il y a un mois. Essaie d'appeler le ballon en profondeur ou de faire plus d'appels.` });
    }

    // 3. Intensité match / entraînement
    const parDate = [...seances].sort((a, b) => a.date.localeCompare(b.date));
    const iM = moy(parDate.filter(s => s.type === "match").slice(-6).map(s => FS.valeur(s, "intensite_pct")));
    const iE = moy(parDate.filter(s => s.type === "entrainement").slice(-6).map(s => FS.valeur(s, "intensite_pct")));
    if (iM && iE) {
      if (iE < iM * 0.75) L.push({ icone: "🔥", texte: `À l'entraînement tu cours moins intensément qu'en match (${Math.round(iE)} % contre ${Math.round(iM)} %). Joue chaque exercice comme un match : c'est comme ça qu'on devient plus fort le samedi.` });
      else L.push({ icone: "💪", texte: `Tes entraînements sont presque aussi intenses que tes matchs (${Math.round(iE)} % contre ${Math.round(iM)} %). Bonne attitude !` });
    }

    // 4. Dernier match : 1re mi-temps contre 2e mi-temps
    const matchs = seances.filter(s => s.type === "match" && Array.isArray(s.minutes) && s.minutes.length >= 10)
      .sort((a, b) => a.date.localeCompare(b.date));
    const dm = matchs[matchs.length - 1];
    if (dm) {
      const mi = Math.floor(dm.minutes.length / 2);
      const p1 = dm.minutes.slice(0, mi).reduce((a, b) => a + b, 0);
      const p2 = dm.minutes.slice(mi).reduce((a, b) => a + b, 0);
      if (p1 > 0 && p2 < p1 * 0.8) L.push({ icone: "🔋", texte: `Au dernier match, tu as fait ${Math.round((1 - p2 / p1) * 100)} % de pas en moins en 2e mi-temps. Travailler l'endurance (footing, fractionné) t'aidera à finir fort.` });
      else if (p1 > 0 && p2 >= p1 * 0.95) L.push({ icone: "🔋", texte: `Au dernier match, tu as tenu le rythme jusqu'au bout. Excellente endurance !` });
    }

    // 5. Frappes : progression et comparaison des deux pieds
    const sf = seances.filter(s => s.type === "frappes" && Array.isArray(s.frappes) && s.frappes.length);
    if (sf.length) {
      const fr = moy(sf.filter(s => s.date > ilYa(28)).map(s => FS.valeur(s, "frappe_moy")));
      const fa = moy(sf.filter(s => s.date <= ilYa(28) && s.date > ilYa(56)).map(s => FS.valeur(s, "frappe_moy")));
      if (fr != null && fa) {
        const d = (fr - fa) / fa;
        if (d > 0.05) L.push({ icone: "🦶", texte: `Tes frappes sont plus puissantes qu'il y a un mois (indice moyen ${Math.round(fr)} contre ${Math.round(fa)}).` });
        else if (d < -0.05) L.push({ icone: "🦶", texte: `Tes frappes sont un peu moins puissantes qu'il y a un mois. Pense à bien armer et à frapper au centre du ballon.` });
      }
      const pied = p => moy(sf.filter(s => s.pied === p).map(s => FS.valeur(s, "frappe_moy")));
      const pd = pied("droit"), pg = pied("gauche");
      if (pd && pg) {
        const [fort, faible, vf, vfa] = pd >= pg ? ["droit", "gauche", pd, pg] : ["gauche", "droit", pg, pd];
        if (vfa < vf * 0.85) L.push({ icone: "⚖️", texte: `Ton pied ${faible} frappe moins fort que ton pied ${fort} (${Math.round(vfa)} contre ${Math.round(vf)}). Quelques frappes du pied ${faible} à chaque séance, et tu deviendras imprévisible !` });
        else L.push({ icone: "⚖️", texte: `Tes deux pieds frappent presque aussi fort l'un que l'autre. Rare et précieux !` });
      }
    }

    // 6. Fatigue accumulée
    const fatigues = entre(ilYa(7), auj).filter(s => Number(s.fatigue) >= 4).length;
    if (fatigues >= 3) L.push({ icone: "😴", texte: `Tu t'es senti très fatigué ${fatigues} fois en 7 jours. Le repos fait partie de l'entraînement : prends un jour off.` });

    // 7. Rappel du dernier objectif
    const avecObjectif = [...seances].filter(s => s.objectif).sort((a, b) => a.date.localeCompare(b.date));
    const obj = avecObjectif[avecObjectif.length - 1];
    if (obj) L.push({ icone: "🎯", texte: `Ton objectif (${FS.dateLisible(obj.date)}) : « ${obj.objectif} »` });

    if (!L.length) L.push({ icone: "📊", texte: "Continue à enregistrer tes séances : les conseils apparaissent après 2 à 3 semaines de données." });
    return L;
  };

  // ---------- Lecture des données du micro:bit ----------
  const NUMERIQUES = ["duree_s", "pas", "pas_marche", "pas_course", "pas_sprint", "sprints", "sprint_max_s",
    "efforts", "sauts", "s_repos", "s_marche", "s_course", "s_sprint", "pic_mg"];
  FS.NUMERIQUES = NUMERIQUES;

  /* Transforme une ligne CSV du journal micro:bit en séance */
  FS.seanceDepuisLigne = function (entetes, valeurs, dateParDefaut) {
    const brut = {};
    entetes.forEach((h, i) => { brut[h.trim()] = (valeurs[i] || "").trim(); });
    if (!/^\d+$/.test(brut.id || "")) return null; // ligne de titres répétée ou abîmée
    const s = {
      id: FS.nouvelId(),
      microbit_id: "mb-" + brut.id,
      date: dateParDefaut || FS.aujourdhui(),
      type: "entrainement",
      titre: "",
      source: "microbit",
      a_completer: true // enlevé quand le joueur enregistre la séance
    };
    for (const c of NUMERIQUES) if (brut[c] !== undefined && brut[c] !== "" && Number(brut[c]) >= 0) s[c] = Number(brut[c]);
    const nombres = t => (t || "").split(";").filter(x => x !== "").map(Number).filter(x => x >= 0);
    if (brut.minutes) s.minutes = nombres(brut.minutes);
    if (brut.mode === "F") {
      s.type = "frappes";
      s.frappes = nombres(brut.frappes);
    }
    return s;
  };

  /* Coupe une ligne CSV en respectant les guillemets ("95;120" reste entier) */
  function couperLigne(ligne, sep) {
    const res = [""];
    let dedans = false;
    for (const c of ligne) {
      if (c === '"') dedans = !dedans;
      else if (c === sep && !dedans) res.push("");
      else res[res.length - 1] += c;
    }
    return res;
  }

  /* Lit un fichier CSV exporté depuis MY_DATA.HTM (ou tout CSV avec les mêmes colonnes) */
  FS.lireCSV = function (texte) {
    const lignes = texte.replace(/^﻿/, "").split(/\r?\n/).filter(l => l.trim());
    if (lignes.length < 2) return [];
    const sep = lignes[0].includes(";") && !lignes[0].includes(",") ? ";" : ",";
    const entetes = couperLigne(lignes[0], sep).map(h => h.trim());
    // Le micro:bit peut ajouter une colonne "Time (...)" si l'horodatage est activé
    const res = [];
    for (const l of lignes.slice(1)) {
      const s = FS.seanceDepuisLigne(entetes, couperLigne(l, sep));
      if (s) res.push(s);
    }
    return res;
  };

  // ---------- Séances de démonstration ----------
  FS.seancesDemo = function () {
    const res = [];
    const d = enDate(FS.aujourdhui());
    d.setDate(d.getDate() - 90);
    let progres = 0;
    let graine = 7;
    const alea = () => { graine = (graine * 9301 + 49297) % 233280; return graine / 233280; };
    while (enIso(d) <= FS.aujourdhui()) {
      const jour = d.getDay(); // 3 = mercredi, 6 = samedi
      if (jour === 3 || jour === 5 || jour === 6) {
        const match = jour === 6;
        const duree = match ? 60 * 60 + Math.round(alea() * 300) : 75 * 60;
        const f = 1 + progres * 0.002;
        const sSprint = Math.round((match ? 180 : 110) * f * (0.8 + alea() * 0.4));
        const sCourse = Math.round((match ? 1300 : 1000) * f * (0.85 + alea() * 0.3));
        const sMarche = Math.round(duree * 0.35);
        const sRepos = Math.max(0, duree - sSprint - sCourse - sMarche);
        const pasSprint = Math.round(sSprint * 3.6), pasCourse = Math.round(sCourse * 2.7), pasMarche = Math.round(sMarche * 1.7);
        const nMin = Math.round(duree / 60);
        const minutes = [];
        for (let i = 0; i < nMin; i++) minutes.push(Math.round((pasSprint + pasCourse + pasMarche) / nMin * (match ? 1.15 - 0.3 * i / nMin : 1) * (0.7 + alea() * 0.6)));
        res.push({
          id: FS.nouvelId(), microbit_id: "demo-" + enIso(d), demo: true, source: "démo",
          date: enIso(d), type: match ? "match" : "entrainement",
          titre: match ? "Match (démo)" : "Entraînement (démo)",
          duree_s: duree, pas: pasSprint + pasCourse + pasMarche,
          pas_marche: pasMarche, pas_course: pasCourse, pas_sprint: pasSprint,
          sprints: Math.round(sSprint / (4 + alea() * 2)), sprint_max_s: Math.round(5 + alea() * 6 * f),
          efforts: Math.round((match ? 45 : 30) * f * (0.8 + alea() * 0.4)), sauts: Math.round((match ? 12 : 8) * (0.6 + alea() * 0.8)),
          s_repos: sRepos, s_marche: sMarche, s_course: sCourse, s_sprint: sSprint, pic_mg: 5000 + Math.round(alea() * 2500),
          minutes,
          buts: match ? Math.floor(alea() * 2.4) : null, passes_d: match ? Math.floor(alea() * 1.8) : null,
          ressenti: String(2 + Math.floor(alea() * 4)), fatigue: String(1 + Math.floor(alea() * 4))
        });
        progres++;
      }
      if (jour === 0 && progres % 2 === 0) {
        // Dimanche : une série de frappes de démo, en alternant les pieds
        const pied = progres % 4 === 0 ? "droit" : "gauche";
        const base = (pied === "droit" ? 62 : 48) + progres * 0.25;
        const frappes = Array.from({ length: 12 }, () => Math.max(10, Math.min(100, Math.round(base + (alea() - 0.5) * 24))));
        res.push({
          id: FS.nouvelId(), microbit_id: "demo-f-" + enIso(d), demo: true, source: "démo",
          date: enIso(d), type: "frappes", titre: "Frappes pied " + pied + " (démo)", pied,
          duree_s: 900, frappes, tirs: 12
        });
      }
      d.setDate(d.getDate() + 1);
    }
    return res;
  };
})();
