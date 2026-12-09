/* FootStats — interface : navigation entre les onglets et affichage.
 * Les données sont dans `D` (chargées au démarrage, enregistrées après chaque changement).
 */
(function () {
  let D = FS.charger();
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const etatProgres = { mesure: "distance_km", periode: "semaine", type: "tous" };

  function sauver() {
    try { FS.enregistrer(D); } catch (e) { if (!FS.enApercu) toast("Impossible d'enregistrer sur cet appareil (stockage plein ou bloqué).", 6000); }
  }

  function toast(msg, duree) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.m);
    toast.m = setTimeout(() => { t.hidden = true; }, duree || 3500);
  }

  /* Fenêtre de confirmation intégrée à la page (remplace confirm(), bloqué dans certains cadres) */
  function confirmer(message) {
    return new Promise(ok => {
      const d = $("#dialogue");
      $("#dialogue-texte").textContent = message;
      d.hidden = false;
      $("#dialogue-oui").focus();
      const fin = rep => { d.hidden = true; $("#dialogue-oui").onclick = $("#dialogue-non").onclick = null; ok(rep); };
      $("#dialogue-oui").onclick = () => fin(true);
      $("#dialogue-non").onclick = () => fin(false);
    });
  }

  function echapper(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------------- Navigation ----------------
  function aller(vue) {
    $$(".vue").forEach(v => v.classList.toggle("active", v.id === "vue-" + vue));
    $$(".barre-nav button").forEach(b => b.classList.toggle("actif", b.dataset.aller === vue));
    if (vue === "saisie" && !aller.edition) remplirFormulaire(null);
    aller.edition = false;
    afficher(vue);
    window.scrollTo(0, 0);
  }
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-aller]");
    if (b) { e.preventDefault(); aller(b.dataset.aller); }
  });

  function afficher(vue) {
    if (vue === "accueil") afficherAccueil();
    if (vue === "seances") afficherListe();
    if (vue === "progres") afficherProgres();
    if (vue === "reglages") afficherReglages();
  }

  // ---------------- Accueil ----------------
  function tuile(valeur, libelle, detail) {
    return `<div class="tuile"><div class="tuile-valeur">${valeur}</div><div class="tuile-libelle">${libelle}</div>${detail ? `<div class="tuile-detail">${detail}</div>` : ""}</div>`;
  }

  function afficherAccueil() {
    const p = D.profil;
    $("#salut").textContent = p.prenom ? `Salut ${p.prenom} ! Prêt pour le prochain match ?` : "Mes performances, semaine après semaine";
    const auj = FS.aujourdhui();
    const lundi = FS.lundi(auj);
    const mois = auj.slice(0, 7);
    const rs = FS.resume(D.seances.filter(s => s.date >= lundi), p);
    const rm = FS.resume(D.seances.filter(s => s.date.startsWith(mois)), p);
    const bloc = r => [
      tuile(r.nb, "séances", r.matchs ? `dont ${r.matchs} match${r.matchs > 1 ? "s" : ""}` : ""),
      tuile(FS.formater(r.distance, 1) + " km", "distance estimée"),
      tuile(FS.formater(r.sprints), "sprints"),
      tuile(FS.formater(r.buts), "buts")
    ].join("");
    $("#tuiles-semaine").innerHTML = bloc(rs);
    $("#tuiles-mois").innerHTML = bloc(rm);

    $("#lecons").innerHTML = FS.lecons(D.seances, p).map(l => `<li><span class="icone">${l.icone}</span><span>${echapper(l.texte)}</span></li>`).join("");

    const rec = FS.records(D.seances, p);
    $("#records").innerHTML = rec.length
      ? rec.map(r => tuile(FS.formater(r.valeur, r.dec) + (r.unite ? " " + r.unite : ""), r.nom, FS.dateLisible(r.seance.date))).join("")
      : '<p class="vide">Tes records apparaîtront ici.</p>';

    // Rappel de sauvegarde : si jamais sauvegardé ou il y a plus de 30 jours
    const al = $("#alerte-sauvegarde");
    const jours = D.derniereSauvegarde ? (Date.now() - new Date(D.derniereSauvegarde)) / 864e5 : Infinity;
    if (D.seances.filter(s => !s.demo).length >= 5 && jours > 30) {
      al.hidden = false;
      al.innerHTML = `💾 Pense à faire une sauvegarde de tes séances. <button class="lien" data-aller="reglages">Sauvegarder</button>`;
    } else al.hidden = true;

    if (!FS.bluetoothDisponible()) {
      $("#etat-ble").textContent = FS.raisonSansBluetooth();
      $("#btn-sync").disabled = true;
    }
  }

  // ---------------- Synchronisation micro:bit ----------------
  $("#btn-sync").addEventListener("click", async () => {
    const etat = t => { $("#etat-ble").textContent = t; };
    const b = $("#btn-sync");
    b.disabled = true;
    try {
      const { seances, enCours } = await FS.synchroniser(etat);
      const n = FS.ajouterSeances(D, seances);
      sauver();
      let msg = n === 0 ? "Aucune nouvelle séance sur le micro:bit." :
        `${n} nouvelle${n > 1 ? "s" : ""} séance${n > 1 ? "s" : ""} récupérée${n > 1 ? "s" : ""} ! Datée${n > 1 ? "s" : ""} d'aujourd'hui : vérifie la date et indique si c'était un match.`;
      if (enCours) msg += " (Une séance est en cours sur le micro:bit : arrête-la avec le bouton A pour la récupérer.)";
      etat(msg);
      afficherAccueil();
      if (n > 0) setTimeout(() => aller("seances"), 1500);
    } catch (e) {
      if (e.name === "NotFoundError") etat("Recherche annulée. Allume le micro:bit et réessaie.");
      else etat("Oups : " + e.message);
    } finally {
      b.disabled = false;
    }
  });

  $("#btn-vider-microbit").addEventListener("click", async () => {
    if (!FS.bluetoothDisponible()) return toast(FS.raisonSansBluetooth(), 6000);
    if (!await confirmer("Vider la mémoire du micro:bit ? Fais d'abord « Récupérer mes séances » pour ne rien perdre.")) return;
    try {
      // Par sécurité, on récupère d'abord tout ce qui n'est pas encore dans l'appli
      const { seances } = await FS.synchroniser(t => toast(t));
      FS.ajouterSeances(D, seances); sauver();
      await FS.viderMicrobit(t => toast(t));
      toast("Mémoire du micro:bit vidée. Les séances sont bien gardées dans l'appli.");
    } catch (e) { toast("Oups : " + e.message, 6000); }
  });

  // ---------------- Import CSV ----------------
  $("#fichier-csv").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const seances = FS.lireCSV(await f.text());
      const n = FS.ajouterSeances(D, seances);
      sauver();
      toast(n ? `${n} séance(s) importée(s). Pense à corriger les dates.` : "Aucune nouvelle séance dans ce fichier.", 5000);
      afficherAccueil();
    } catch (err) { toast("Fichier illisible : " + err.message, 6000); }
    e.target.value = "";
  });

  // ---------------- Liste des séances ----------------
  $("#filtre-type").addEventListener("change", afficherListe);

  function afficherListe() {
    const filtre = $("#filtre-type").value;
    const liste = D.seances.filter(s => filtre === "tous" || s.type === filtre)
      .sort((a, b) => b.date.localeCompare(a.date));
    const ul = $("#liste-seances");
    if (!liste.length) {
      ul.innerHTML = '<li class="vide">Aucune séance pour l\'instant.</li>';
      return;
    }
    ul.innerHTML = liste.map(s => {
      const dist = FS.distanceKm(s, D.profil);
      let infos = [
        s.duree_s ? Math.round(s.duree_s / 60) + " min" : null,
        dist ? FS.formater(dist, 1) + " km" : null,
        s.sprints != null ? s.sprints + " sprints" : null,
        s.buts ? s.buts + " but" + (s.buts > 1 ? "s" : "") : null
      ].filter(Boolean).join(" · ");
      if (s.type === "frappes" && s.frappes && s.frappes.length) {
        infos = `${s.frappes.length} frappes · meilleure ${Math.max(...s.frappes)}/100` + (s.pied ? ` · pied ${s.pied}` : "");
      }
      return `<li><button class="seance ${s.type}" data-id="${s.id}">
        <span class="badge ${s.type}">${FS.TYPES[s.type] || s.type}</span>
        <span class="seance-texte"><strong>${FS.dateLisible(s.date)}</strong>${s.titre ? " — " + echapper(s.titre) : ""}<br><small>${infos || "Pas de mesures"}</small></span>
        <span class="chevron">›</span></button></li>`;
    }).join("");
  }

  $("#liste-seances").addEventListener("click", e => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    const s = D.seances.find(x => x.id === b.dataset.id);
    remplirFormulaire(s);
    aller.edition = true;
    aller("saisie");
  });

  // ---------------- Formulaire séance ----------------
  const CHAMPS_NUM = ["pas", "sprints", "sprint_max_s", "efforts", "sauts", "buts", "passes_d", "tirs", "recuperations", "minutes_jouees"];
  const CHAMPS_TXT = ["titre", "type", "date", "ressenti", "fatigue", "appris", "objectif", "pied"];

  function remplirFormulaire(s) {
    const f = $("#form-seance");
    f.reset();
    f.seance_id.value = s ? s.id : "";
    f.date.value = s ? s.date : FS.aujourdhui();
    for (const c of CHAMPS_TXT) if (s && s[c] != null) f[c].value = s[c];
    for (const c of CHAMPS_NUM) f[c].value = s && s[c] != null ? s[c] : "";
    f.duree_min.value = s && s.duree_s != null ? Math.round(s.duree_s / 60) : "";
    $("#btn-supprimer").hidden = !s;
    $("#t-saisie").textContent = s ? "Ma séance" : "Nouvelle séance";
    let info = "";
    if (s && s.source === "microbit") {
      const dist = FS.distanceKm(s, D.profil);
      const intens = FS.valeur(s, "intensite_pct");
      info = `Mesuré par le micro:bit. Distance estimée : ${FS.formater(dist, 2)} km` + (intens != null ? ` · intensité ${Math.round(intens)} %` : "") + ".";
    } else if (!s || s.source !== "démo") info = "Remplis ce que tu connais, tout est facultatif.";
    $("#source-info").textContent = info;
    // Bloc frappes : visible pour une séance de frappes
    const estFrappes = (s && s.type === "frappes") || f.type.value === "frappes";
    $("#bloc-frappes").hidden = !estFrappes;
    const fr = s && Array.isArray(s.frappes) ? s.frappes : [];
    $("#tuiles-frappes").innerHTML = fr.length ? [
      tuile(fr.length, "frappes mesurées"),
      tuile(Math.max(...fr) + "/100", "meilleure frappe"),
      tuile(Math.round(fr.reduce((a, b) => a + b, 0) / fr.length) + "/100", "moyenne")
    ].join("") : '<p class="aide">Pas de frappes mesurées : passe le micro:bit en mode F (boutons A+B), attaché à la cheville.</p>';
    setTimeout(() => {
      FS.courbe($("#graph-seance"), s && s.type !== "frappes" ? s.minutes : null);
      if (fr.length) FS.barres($("#graph-frappes"), fr.map((_, i) => "n°" + (i + 1)), [{ nom: "Indice", classe: "frappes", valeurs: fr }], v => FS.formater(v));
      else $("#graph-frappes").innerHTML = "";
    }, 0);
  }
  $("#form-seance").type.addEventListener("change", e => { $("#bloc-frappes").hidden = e.target.value !== "frappes"; });

  $("#form-seance").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    let s = D.seances.find(x => x.id === f.seance_id.value);
    const nouveau = !s;
    if (nouveau) s = { id: FS.nouvelId(), source: "manuel" };
    for (const c of CHAMPS_TXT) s[c] = f[c].value.trim();
    for (const c of CHAMPS_NUM) s[c] = f[c].value === "" ? null : Number(f[c].value);
    const dm = f.duree_min.value;
    // On ne remplace la durée exacte du micro:bit que si elle a été modifiée
    if (dm === "") s.duree_s = null;
    else if (s.duree_s == null || Math.round(s.duree_s / 60) !== Number(dm)) s.duree_s = Number(dm) * 60;
    if (nouveau) D.seances.push(s);
    sauver();
    toast("Séance enregistrée ✔");
    aller("seances");
  });

  $("#btn-supprimer").addEventListener("click", async () => {
    const id = $("#form-seance").seance_id.value;
    if (!await confirmer("Supprimer cette séance ?")) return;
    D.seances = D.seances.filter(s => s.id !== id);
    sauver();
    toast("Séance supprimée");
    aller("seances");
  });

  // ---------------- Progrès ----------------
  $("#choix-mesure").innerHTML = FS.MESURES.map(m => `<option value="${m.cle}">${m.nom}</option>`).join("");
  $("#choix-mesure").addEventListener("change", e => { etatProgres.mesure = e.target.value; afficherProgres(); });
  $$("[data-periode]").forEach(b => b.addEventListener("click", () => {
    etatProgres.periode = b.dataset.periode;
    $$("[data-periode]").forEach(x => x.classList.toggle("actif", x === b));
    afficherProgres();
  }));
  $$("[data-ptype]").forEach(b => b.addEventListener("click", () => {
    etatProgres.type = b.dataset.ptype;
    $$("[data-ptype]").forEach(x => x.classList.toggle("actif", x === b));
    afficherProgres();
  }));
  window.addEventListener("resize", () => { if ($("#vue-progres").classList.contains("active")) afficherProgres(); });

  function afficherProgres() {
    const m = FS.mesure(etatProgres.mesure);
    const { periode, type } = etatProgres;
    const seances = D.seances.filter(s => type === "tous" || s.type === type);
    const serie = FS.serieParPeriode(seances, m.cle, periode, D.profil, periode === "mois" ? 24 : 26);
    const libelles = serie.cles.map(c => FS.libellePeriode(c, periode));
    const fmt = (v, court) => v == null ? "—" : FS.formater(v, court ? (v < 10 && m.decimales ? 1 : 0) : m.decimales) + (court ? "" : " " + m.unite);
    const empile = type === "tous" && m.agregat === "somme";
    let series;
    if (empile) {
      series = [
        { nom: "Entraînements", classe: "entrainement", valeurs: serie.parType.entrainement },
        { nom: "Matchs", classe: "match", valeurs: serie.parType.match },
        { nom: "Frappes", classe: "frappes", valeurs: serie.parType.frappes }
      ].filter(s => s.valeurs.some(v => v > 0));
      if (!series.length) series = [{ nom: m.nom, classe: "entrainement", valeurs: serie.total }];
      $("#legende").innerHTML = series.length < 2 ? "" : series.map(s => `<span><span class="pastille ${s.classe}"></span>${s.nom}</span>`).join("");
    } else {
      series = [{ nom: m.nom, classe: type === "tous" ? (m.cle.startsWith("frappe") ? "frappes" : "entrainement") : type, valeurs: serie.total }];
      $("#legende").innerHTML = "";
    }
    const quoi = { somme: "total", max: "meilleure valeur", moyenne: "moyenne" }[m.agregat];
    $("#graph-titre").textContent = `${m.nom} (${m.unite}) — ${quoi} par ${periode === "mois" ? "mois" : "semaine"}`;
    FS.barres($("#graph-progres"), libelles, series, fmt);

    // Tableau (accessibilité + lecture des chiffres exacts)
    const lignes = serie.cles.map((c, i) => `<tr><td>${libelles[i]}</td>${series.map(s => `<td>${fmt(s.valeurs[i])}</td>`).join("")}</tr>`).reverse().join("");
    $("#tableau-progres").innerHTML = `<table><thead><tr><th>${periode === "mois" ? "Mois" : "Semaine du"}</th>${series.map(s => `<th>${s.nom}</th>`).join("")}</tr></thead><tbody>${lignes}</tbody></table>`;

    // Comparaison match / entraînement (moyenne par séance)
    const cmp = ["distance_km", "sprints_par_10min", "intensite_pct", "efforts", "sprint_max_s"].map(cle => {
      const mm = FS.mesure(cle);
      const moyType = t => FS.agreger(D.seances.filter(s => s.type === t).map(s => FS.valeur(s, cle, D.profil)), "moyenne");
      return `<tr><td>${mm.nom}</td><td>${FS.formater(moyType("match"), mm.decimales)}</td><td>${FS.formater(moyType("entrainement"), mm.decimales)}</td><td>${mm.unite}</td></tr>`;
    }).join("");
    $("#comparaison").innerHTML = `<table><thead><tr><th>En moyenne par séance</th><th>Match</th><th>Entraînement</th><th></th></tr></thead><tbody>${cmp}</tbody></table>`;
  }

  // ---------------- Réglages ----------------
  function afficherReglages() {
    const f = $("#form-profil");
    for (const c of ["prenom", "taille_cm", "poste", "club"]) f[c].value = D.profil[c] || "";
    $("#version").textContent = FS.VERSION;
  }

  $("#form-profil").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    for (const c of ["prenom", "taille_cm", "poste", "club"]) D.profil[c] = f[c].value.trim();
    sauver();
    toast("Profil enregistré ✔");
  });

  $("#btn-export-json").addEventListener("click", () => { FS.exporterJSON(D); toast("Sauvegarde téléchargée ✔"); });
  $("#btn-export-csv").addEventListener("click", () => FS.exporterCSV(D));
  $("#fichier-json").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const nouv = FS.restaurerJSON(await f.text());
      if (await confirmer(`Remplacer les données actuelles (${D.seances.length} séances) par celles du fichier (${nouv.seances.length} séances) ?`)) {
        D = nouv; sauver(); toast("Sauvegarde restaurée ✔"); afficherReglages();
      }
    } catch (err) { toast(err.message, 6000); }
    e.target.value = "";
  });

  $("#btn-demo").addEventListener("click", () => {
    const n = FS.ajouterSeances(D, FS.seancesDemo());
    sauver();
    toast(`${n} séances de démo ajoutées. Va voir l'onglet Progrès !`);
  });
  $("#btn-demo-suppr").addEventListener("click", () => {
    const avant = D.seances.length;
    D.seances = D.seances.filter(s => !s.demo);
    sauver();
    toast(`${avant - D.seances.length} séances de démo supprimées.`);
  });

  // ---------------- Démarrage ----------------
  // Aperçu dans un cadre (ex. artefact Claude) : on montre des séances de démo si c'est vide
  if (FS.enApercu && D.seances.length === 0) {
    FS.ajouterSeances(D, FS.seancesDemo());
    D.profil.prenom = D.profil.prenom || "Champion";
    D.profil.taille_cm = D.profil.taille_cm || 150;
    try { sauver(); } catch (e) { /* stockage indisponible : l'aperçu marche quand même */ }
  }
  afficherAccueil();
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  // Demande au navigateur de ne pas effacer les données en cas de manque de place
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
