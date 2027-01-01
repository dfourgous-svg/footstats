/* FootStats — interface : navigation entre les onglets et affichage.
 * Les données sont dans `D` (chargées au démarrage, enregistrées après chaque changement).
 */
(function () {
  let D = FS.charger();
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const etatProgres = { mesure: "distance_km", periode: "semaine", type: "tous" };

  let dernierEnregistrementOk = true;
  /* Enregistre tout. Renvoie false si l'appareil a refusé (stockage plein ou bloqué). */
  function sauver() {
    try { FS.enregistrer(D); dernierEnregistrementOk = true; } catch (e) {
      dernierEnregistrementOk = false;
      if (!FS.enApercu) toast("⚠️ Impossible d'enregistrer sur cet appareil : la mémoire est pleine ou bloquée. Fais une sauvegarde dans Réglages.", 8000);
    }
    return dernierEnregistrementOk || FS.enApercu;
  }

  // L'appli peut être ouverte dans deux fenêtres : on relit les données quand l'autre a enregistré
  window.addEventListener("storage", () => {
    if (!dernierEnregistrementOk) return;
    D = FS.charger();
    if (vueActuelle !== "saisie") afficher(vueActuelle);
  });

  function toast(msg, duree) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toast.m);
    toast.m = setTimeout(() => { t.hidden = true; }, duree || 3500);
  }

  /* Bloque ce qui est derrière une fenêtre ouverte (clavier et lecteur d'écran) */
  function bloquerFond(oui) { for (const e of $$("header, main, nav")) e.inert = oui; }

  /* Fenêtre de confirmation intégrée à la page (remplace confirm(), bloqué dans certains cadres).
   * options : { oui: "texte du bouton", danger: true si l'action efface quelque chose } */
  function confirmer(message, options) {
    const o = options || {};
    return new Promise(ok => {
      const d = $("#dialogue"), oui = $("#dialogue-oui"), non = $("#dialogue-non");
      const avant = document.activeElement;
      $("#dialogue-texte").textContent = message;
      oui.textContent = o.oui || "Confirmer";
      non.textContent = o.non || "Annuler";
      oui.classList.toggle("btn-danger-plein", !!o.danger);
      d.hidden = false;
      bloquerFond(true);
      (o.danger ? non : oui).focus();
      const fin = rep => {
        d.hidden = true; bloquerFond(false);
        oui.onclick = non.onclick = d.onkeydown = null;
        if (avant && avant.focus) avant.focus();
        ok(rep);
      };
      oui.onclick = () => fin(true);
      non.onclick = () => fin(false);
      d.onkeydown = e => { if (e.key === "Escape") fin(false); };
    });
  }

  function echapper(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // ---------------- Navigation ----------------
  let vueActuelle = "accueil", seanceOuverte = null;
  let formModifie = false; // vrai si le formulaire contient des changements pas encore enregistrés

  function montrer(vue, id) {
    vueActuelle = vue;
    seanceOuverte = id || null;
    formModifie = false;
    $$(".vue").forEach(v => v.classList.toggle("active", v.id === "vue-" + vue));
    const onglet = vue === "saisie" ? "seances" : vue;
    $$(".barre-nav button").forEach(b => {
      b.classList.toggle("actif", b.dataset.aller === onglet);
      if (b.dataset.aller === onglet) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (vue === "saisie") remplirFormulaire(D.seances.find(s => s.id === id) || null);
    afficher(vue);
    window.scrollTo(0, 0);
  }

  const demanderQuitter = () => confirmer("Tu n'as pas enregistré cette séance. Quitter quand même ?", { oui: "Quitter", non: "Rester", danger: true });

  /* Change d'écran. `id` : séance à ouvrir dans le formulaire.
   * `remplacer` : l'écran actuel ne doit pas revenir avec le bouton retour. */
  async function aller(vue, id, remplacer) {
    if (formModifie && !await demanderQuitter()) return;
    const etat = { vue, id: id || null };
    const memeEcran = vue === vueActuelle && etat.id === seanceOuverte;
    history[remplacer || memeEcran ? "replaceState" : "pushState"](etat, "");
    montrer(vue, id);
  }

  // Bouton retour du téléphone : on revient à l'écran d'avant au lieu de quitter l'appli
  history.replaceState({ vue: "accueil", id: null }, "");
  window.addEventListener("popstate", async e => {
    const cible = e.state || { vue: "accueil", id: null };
    const fenetreOuverte = !$("#dialogue").hidden || !$("#bienvenue").hidden;
    if (formModifie || fenetreOuverte) {
      history.pushState({ vue: vueActuelle, id: seanceOuverte }, ""); // on reste ici pour l'instant
      if (!$("#dialogue").hidden) return $("#dialogue-non").click();
      if (!$("#bienvenue").hidden) return fermerVideo();
      if (await demanderQuitter()) { formModifie = false; history.back(); }
      return;
    }
    montrer(cible.vue, cible.id);
  });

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

  function verifierBluetooth() {
    const ok = FS.bluetoothDisponible();
    if (!ok) $("#etat-ble").textContent = FS.raisonSansBluetooth();
    else if ($("#btn-sync").disabled && !syncEnCours) $("#etat-ble").textContent = "Allume le micro:bit, puis appuie sur le bouton.";
    $("#btn-sync").disabled = !ok || syncEnCours;
  }

  function afficherAccueil() {
    const p = D.profil;
    $("#salut").textContent = p.prenom ? `Salut ${p.prenom} ! Prêt pour le prochain match ?` : "Mes performances, semaine après semaine";
    const auj = FS.aujourdhui();
    const lundi = FS.lundi(auj);
    const mois = auj.slice(0, 7);
    const rs = FS.resume(D.seances.filter(s => s.date >= lundi && s.date <= auj), p);
    const rm = FS.resume(D.seances.filter(s => s.date.startsWith(mois)), p);
    const bloc = r => [
      tuile(r.nb, r.nb > 1 ? "séances" : "séance", r.matchs ? `dont ${r.matchs} match${r.matchs > 1 ? "s" : ""}` : ""),
      tuile(FS.formater(r.distance, 1) + " km", "distance estimée"),
      tuile(FS.formater(r.sprints), "sprints"),
      tuile(FS.formater(r.buts), "buts")
    ].join("");
    // Ordre des blocs choisi dans config.js ; sans séance, on montre seulement les premiers pas
    const vide = D.seances.length === 0;
    $("#premiers-pas").hidden = !vide;
    const blocs = $("#blocs-accueil");
    blocs.hidden = vide;
    for (const b of Array.from(blocs.children)) b.hidden = !FS.BLOCS_ACCUEIL.includes(b.dataset.bloc);
    for (const nom of FS.BLOCS_ACCUEIL) { const b = blocs.querySelector(`[data-bloc="${nom}"]`); if (b) blocs.appendChild(b); }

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

    verifierBluetooth();
  }

  // ---------------- Synchronisation micro:bit ----------------
  let syncEnCours = false;
  const pluriel = (n, mot) => `${n} ${mot.split(" ").map(m => m + (n > 1 ? "s" : "")).join(" ")}`;

  $("#btn-sync").addEventListener("click", async () => {
    const etat = t => { $("#etat-ble").textContent = t; };
    if (syncEnCours) return;
    syncEnCours = true;
    verifierBluetooth();
    try {
      const { seances, enCours, complet } = await FS.synchroniser(etat);
      const avant = D.seances.length;
      const n = FS.ajouterSeances(D, seances);
      if (n && !sauver()) { etat("Les séances sont lues, mais cet appareil n'arrive pas à les enregistrer. Elles sont toujours sur le micro:bit."); return; }
      let msg = n === 0 ? "Aucune nouvelle séance sur le micro:bit." : `${pluriel(n, "nouvelle séance")} !`;
      if (!complet) msg += " Il en manque peut-être : rapproche le micro:bit et recommence.";
      if (enCours) msg += " Une séance est en cours : arrête-la avec le bouton A, puis recommence.";
      etat(msg);
      if (vueActuelle !== "accueil") { if (n) toast(msg); return; } // le joueur est déjà parti ailleurs
      if (n === 0) return;
      if (!complet || enCours) toast(msg, 7000);
      if (n === 1) aller("saisie", D.seances[avant].id);
      else aller("seances");
    } catch (e) { etat(FS.messageErreurBluetooth(e)); }
    finally {
      syncEnCours = false;
      $("#btn-sync").disabled = !FS.bluetoothDisponible();
      if (vueActuelle === "accueil" && D.seances.length) { const t = $("#etat-ble").textContent; afficherAccueil(); $("#etat-ble").textContent = t; }
    }
  });

  $("#btn-vider-microbit").addEventListener("click", async () => {
    if (!FS.bluetoothDisponible()) return toast(FS.raisonSansBluetooth(), 6000);
    if (syncEnCours) return;
    if (!await confirmer("Vider la mémoire du micro:bit ? L'appli récupère d'abord les séances qui lui manquent.", { oui: "Vider", danger: true })) return;
    syncEnCours = true;
    try {
      await FS.viderMicrobit(t => toast(t, 20000), seances => { FS.ajouterSeances(D, seances); return sauver(); });
      toast("Mémoire du micro:bit vidée. Les séances sont bien gardées dans l'appli.", 5000);
    } catch (e) { toast(FS.messageErreurBluetooth(e), 8000); }
    finally { syncEnCours = false; }
  });

  // ---------------- Import CSV ----------------
  $("#fichier-csv").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const seances = FS.lireCSV(await f.text());
      const n = FS.ajouterSeances(D, seances);
      if (!sauver()) return;
      toast(n ? `${pluriel(n, "séance importée")}. Pense à vérifier les dates.` : "Aucune nouvelle séance dans ce fichier.", 5000);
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
    const aFaire = D.seances.filter(s => s.a_completer).length;
    $("#consigne-seances").hidden = !aFaire;
    $("#consigne-seances").textContent = `${pluriel(aFaire, "séance")} à compléter : ouvre-${aFaire > 1 ? "les" : "la"} pour vérifier la date et noter tes actions.`;
    const ul = $("#liste-seances");
    if (!liste.length) {
      ul.innerHTML = `<li class="vide">${D.seances.length ? "Aucune séance de ce type." : "Aucune séance pour l'instant. Récupère-la depuis l'Accueil."}</li>`;
      return;
    }
    ul.innerHTML = liste.map(s => {
      const dist = FS.distanceKm(s, D.profil);
      let infos = [
        s.duree_s ? Math.round(s.duree_s / 60) + " min" : null,
        dist ? FS.formater(dist, 1) + " km" : null,
        s.sprints != null ? pluriel(s.sprints, "sprint") : null,
        s.buts ? pluriel(s.buts, "but") : null
      ].filter(Boolean).join(" · ");
      if (s.type === "frappes" && s.frappes && s.frappes.length) {
        infos = `${s.frappes.length} frappes · meilleure ${Math.max(...s.frappes)}/100` + (s.pied ? ` · pied ${echapper(s.pied)}` : "");
      }
      return `<li><button class="seance" data-id="${echapper(s.id)}">
        <span class="badge ${echapper(s.type)}">${echapper(FS.TYPES[s.type] || s.type)}</span>
        <span class="seance-texte"><strong>${FS.dateLisible(s.date)}</strong>${s.titre ? " — " + echapper(s.titre) : ""}${s.a_completer ? ' <span class="a-completer">À compléter</span>' : ""}<br><small>${infos || "Pas de mesures"}</small></span>
        <span class="chevron">›</span></button></li>`;
    }).join("");
  }

  $("#liste-seances").addEventListener("click", e => {
    const b = e.target.closest("[data-id]");
    if (!b) return;
    aller("saisie", b.dataset.id);
  });

  // ---------------- Formulaire séance ----------------
  const CHAMPS_NUM = ["pas", "sprints", "sprint_max_s", "efforts", "sauts", ...FS.ACTIONS.map(a => a.cle)];
  const CHAMPS_TXT = ["titre", "type", "date", "ressenti", "fatigue", "appris", "objectif", "pied"];

  // Champs « Mes actions », créés à partir de FS.ACTIONS (config.js)
  $("#champs-actions").innerHTML = FS.ACTIONS.map(a => {
    const champ = `<input type="number" inputmode="numeric" id="action-${a.cle}" name="${a.cle}" min="0" max="${a.max || 9999}">`;
    return `<div class="champ"><label for="action-${a.cle}">${echapper(a.nom)}</label>${a.boutons
      ? `<div class="compteur"><button type="button" data-plus="-1" aria-label="${echapper(a.nom)} : enlever 1">−</button>${champ}<button type="button" data-plus="1" aria-label="${echapper(a.nom)} : ajouter 1">+</button></div>` : champ}</div>`;
  }).join("");
  $("#champs-actions").addEventListener("click", e => {
    const b = e.target.closest("[data-plus]");
    if (!b) return;
    const champ = b.parentElement.querySelector("input");
    champ.value = Math.min(Number(champ.max), Math.max(0, (Number(champ.value) || 0) + Number(b.dataset.plus)));
    formModifie = true;
  });
  $("#form-seance").addEventListener("input", () => { formModifie = true; });

  function remplirFormulaire(s) {
    const f = $("#form-seance");
    f.reset();
    f.seance_id.value = s ? s.id : "";
    f.date.max = FS.aujourdhui();
    f.date.value = s ? s.date : FS.aujourdhui();
    $("#consigne-saisie").hidden = !(s && s.a_completer);
    $("#consigne-saisie").textContent = s && s.type === "frappes"
      ? "Série récupérée ! Vérifie la date et indique le pied utilisé."
      : "Séance récupérée ! Vérifie la date, choisis Match ou Entraînement, puis note tes actions.";
    for (const c of CHAMPS_TXT) if (s && s[c] != null) f[c].value = s[c];
    for (const c of CHAMPS_NUM) f[c].value = s && s[c] != null ? s[c] : "";
    f.duree_min.value = s && s.duree_s != null ? Math.round(s.duree_s / 60) : "";
    $("#btn-supprimer").hidden = !s;
    $("#t-saisie").textContent = s ? "Ma séance" : "Nouvelle séance";
    let info = "";
    if (s && s.source === "microbit") {
      const dist = FS.distanceKm(s, D.profil);
      const intens = FS.valeur(s, "intensite_pct");
      info = s.type === "frappes" ? "Mesuré par le micro:bit, à la cheville." : `Mesuré par le micro:bit. Distance estimée : ${FS.formater(dist, 2)} km` + (intens != null ? ` · intensité ${Math.round(intens)} %.` : ".");
    } else if (!s || s.source !== "démo") info = "Remplis ce que tu connais, tout est facultatif.";
    $("#source-info").textContent = info;
    // Bloc frappes : visible pour une séance de frappes
    const estFrappes = f.type.value === "frappes";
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
    const premiereFois = nouveau || s.a_completer;
    const original = Object.assign({}, s);
    for (const c of CHAMPS_TXT) s[c] = f[c].value.trim();
    for (const c of CHAMPS_NUM) s[c] = f[c].value === "" ? null : Number(f[c].value);
    const dm = f.duree_min.value;
    // On ne remplace la durée exacte du micro:bit que si elle a été modifiée
    if (dm === "") s.duree_s = null;
    else if (s.duree_s == null || Math.round(s.duree_s / 60) !== Number(dm)) s.duree_s = Number(dm) * 60;
    delete s.a_completer;
    if (nouveau) D.seances.push(s);
    if (!sauver()) {
      // On remet tout comme avant : la saisie reste à l'écran et le joueur peut réessayer
      if (nouveau) D.seances.pop();
      else { for (const c of Object.keys(s)) delete s[c]; Object.assign(s, original); }
      return;
    }
    const record = premiereFois && D.seances.length > 2 && FS.records(D.seances, D.profil).find(r => r.seance === s);
    toast(record ? `🏆 Nouveau record ! ${record.nom} : ${FS.formater(record.valeur, record.dec)} ${record.unite}` : "Séance enregistrée ✔", record ? 6000 : 3500);
    formModifie = false;
    aller("seances", null, true);
  });

  $("#btn-supprimer").addEventListener("click", async () => {
    const id = $("#form-seance").seance_id.value;
    if (!await confirmer("Supprimer cette séance ? Elle ne pourra pas être récupérée.", { oui: "Supprimer", danger: true })) return;
    const s = D.seances.find(x => x.id === id);
    // On retient son numéro : sinon elle reviendrait à la prochaine récupération du micro:bit
    if (s && s.microbit_id && !s.demo) D.ignorees.push(s.microbit_id);
    D.seances = D.seances.filter(x => x.id !== id);
    if (sauver()) toast("Séance supprimée");
    formModifie = false;
    aller("seances", null, true);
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
    const vide = D.seances.length === 0;
    $("#progres-vide").hidden = !vide;
    $("#progres-plein").hidden = vide;
    if (vide) return;
    for (const b of $$(".segmente button")) b.setAttribute("aria-pressed", b.classList.contains("actif"));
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
    FS.barres($("#graph-progres"), libelles, series, fmt, $("#graph-titre").textContent);

    // Tableau (accessibilité + lecture des chiffres exacts)
    const lignes = serie.cles.map((c, i) => `<tr><td>${libelles[i]}</td>${series.map(s => `<td>${fmt(s.valeurs[i])}</td>`).join("")}</tr>`).reverse().join("");
    $("#tableau-progres").innerHTML = `<table><thead><tr><th>${periode === "mois" ? "Mois" : "Semaine du"}</th>${series.map(s => `<th>${s.nom}</th>`).join("")}</tr></thead><tbody>${lignes}</tbody></table>`;

    // Comparaison match / entraînement (moyenne par séance)
    const cmp = ["distance_km", "sprints_par_10min", "intensite_pct", "efforts", "sprint_max_s"].map(cle => {
      const mm = FS.mesure(cle);
      const moyType = t => FS.agreger(D.seances.filter(s => s.type === t).map(s => FS.valeur(s, cle, D.profil)), "moyenne");
      return `<tr><td>${mm.nom}${/^(km|s|%)$/.test(mm.unite) ? ` (${mm.unite})` : ""}</td><td>${FS.formater(moyType("match"), mm.decimales)}</td><td>${FS.formater(moyType("entrainement"), mm.decimales)}</td></tr>`;
    }).join("");
    $("#comparaison").innerHTML = `<table><thead><tr><th>En moyenne par séance</th><th>Match</th><th>Entraîn.</th></tr></thead><tbody>${cmp}</tbody></table>`;
  }

  // ---------------- Réglages ----------------
  function afficherReglages() {
    const f = $("#form-profil");
    for (const c of ["prenom", "taille_cm", "poste", "club"]) f[c].value = D.profil[c] || "";
    $("#version").textContent = FS.VERSION;
    $("#carte-videos").hidden = !FS.VIDEOS.length;
    $("#titre-videos").textContent = FS.VIDEOS.length > 1 ? "Les vidéos" : "La vidéo";
    $("#liste-videos").innerHTML = FS.VIDEOS.map(v => `<li><button type="button" data-video="${echapper(v.id)}"><img src="${echapper(v.affiche)}" alt="" loading="lazy"><span>▶️ ${echapper(v.titre)}</span></button></li>`).join("");
  }

  $("#form-profil").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    for (const c of ["prenom", "taille_cm", "poste", "club"]) D.profil[c] = f[c].value.trim();
    if (sauver()) toast("Profil enregistré ✔");
  });

  /* À appeler quand une sauvegarde est vraiment faite : le rappel de l'accueil repart pour 30 jours */
  function sauvegardeFaite(message) {
    D.derniereSauvegarde = new Date().toISOString();
    sauver();
    toast(message, 5000);
  }
  $("#btn-export-json").addEventListener("click", async () => {
    if (await FS.exporterJSON(D)) sauvegardeFaite("Sauvegarde créée ✔ Range bien le fichier.");
    else toast("Sauvegarde annulée.");
  });
  $("#btn-copier-json").addEventListener("click", async () => {
    const texte = FS.texteSauvegarde(D);
    try {
      await navigator.clipboard.writeText(texte);
      sauvegardeFaite("Sauvegarde copiée ✔ Colle-la maintenant dans une note ou un e-mail.");
    } catch (e) {
      $("#texte-json").value = texte;
      $("#texte-json").select();
      toast("Copie le texte sélectionné, puis colle-le dans une note.", 6000);
    }
  });
  async function restaurer(texte) {
    try {
      const nouv = FS.restaurerJSON(texte);
      if (!await confirmer(`Remplacer les données actuelles (${pluriel(D.seances.length, "séance")}) par celles de la sauvegarde (${pluriel(nouv.seances.length, "séance")}) ?`, { oui: "Remplacer", danger: true })) return;
      if (D.seances.length) FS.garderCopie(D);
      const anciennes = D;
      D = nouv;
      if (!sauver()) { D = anciennes; return; }
      $("#texte-json").value = "";
      toast("Sauvegarde restaurée ✔");
      afficherReglages();
    } catch (err) { toast(err.message, 6000); }
  }
  $("#btn-coller-json").addEventListener("click", () => restaurer($("#texte-json").value.trim()));
  $("#btn-export-csv").addEventListener("click", () => FS.exporterCSV(D));
  $("#fichier-json").addEventListener("change", async e => {
    const f = e.target.files[0];
    if (!f) return;
    await restaurer(await f.text());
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

  // ---------------- Bienvenue et vidéos ----------------
  /* Première ouverture : vidéo d'explication (s'il y en a une), puis prénom et taille.
   * Ensuite, les vidéos se revoient depuis Réglages avec la même fenêtre. */
  let videoOuverte = null, apresVideo = null;
  const lecteur = $("#lecteur");

  function ouvrirVideo(v, suite) {
    videoOuverte = v;
    apresVideo = suite || null;
    $("#bienvenue-titre").textContent = v.titre;
    $("#form-bienvenue").hidden = true;
    $("#bienvenue-video").hidden = false;
    $("#lecteur-info").textContent = "";
    $("#btn-lire").hidden = false;
    $("#btn-passer").textContent = suite ? "Passer" : "Fermer";
    lecteur.poster = v.affiche || "";
    lecteur.src = v.fichier;
    $("#bienvenue").hidden = false;
    bloquerFond(true);
    $("#bienvenue-titre").focus();
  }

  function fermerVideo() {
    if (!videoOuverte) return; // l'écran prénom et taille se valide avec son bouton
    lecteur.pause();
    lecteur.removeAttribute("src");
    lecteur.load();
    if (!D.videos_vues.includes(videoOuverte.id)) { D.videos_vues.push(videoOuverte.id); sauver(); }
    videoOuverte = null;
    const suite = apresVideo;
    apresVideo = null;
    if (suite) return suite();
    $("#bienvenue").hidden = true;
    bloquerFond(false);
  }

  // Le son n'est autorisé qu'après un appui : la vidéo ne peut pas démarrer toute seule
  $("#btn-lire").addEventListener("click", () => { lecteur.play().catch(() => {}); });
  lecteur.addEventListener("playing", () => { $("#btn-lire").hidden = true; $("#lecteur-info").textContent = ""; });
  lecteur.addEventListener("ended", () => { $("#btn-passer").textContent = apresVideo ? "Continuer" : "Fermer"; });
  lecteur.addEventListener("error", () => {
    if (videoOuverte) $("#lecteur-info").textContent = "La vidéo ne se charge pas. Il faut Internet pour la regarder : tu la retrouveras dans Réglages.";
  });
  $("#btn-passer").addEventListener("click", fermerVideo);
  $("#bienvenue").addEventListener("keydown", e => { if (e.key === "Escape") fermerVideo(); });
  $("#liste-videos").addEventListener("click", e => {
    const b = e.target.closest("[data-video]");
    if (b) ouvrirVideo(FS.VIDEOS.find(v => v.id === b.dataset.video));
  });

  function demanderProfil() {
    const f = $("#form-bienvenue");
    f.prenom.value = D.profil.prenom || "";
    f.taille_cm.value = D.profil.taille_cm || "";
    $("#bienvenue-titre").textContent = `Bienvenue dans ${FS.NOM_APPLI} !`;
    $("#bienvenue-video").hidden = true;
    f.hidden = false;
    $("#bienvenue").hidden = false;
    bloquerFond(true);
    $("#bienvenue-titre").focus();
  }
  $("#form-bienvenue").addEventListener("submit", e => {
    e.preventDefault();
    const f = e.target;
    for (const c of ["prenom", "taille_cm"]) D.profil[c] = f[c].value.trim();
    D.bienvenue_vue = true;
    sauver();
    $("#bienvenue").hidden = true;
    bloquerFond(false);
    afficherAccueil();
  });

  function accueillir() {
    const video = FS.VIDEOS[0];
    const fin = () => {
      if (!D.bienvenue_vue && !D.seances.length) return demanderProfil();
      $("#bienvenue").hidden = true;
      bloquerFond(false);
    };
    if (video && !D.videos_vues.includes(video.id)) ouvrirVideo(video, fin);
    else fin();
  }

  // ---------------- Démarrage ----------------
  $("#nom-appli").textContent = document.title = FS.NOM_APPLI;
  if (FS.donneesAbimees) {
    $("#alerte-donnees").hidden = false;
    $("#alerte-donnees").textContent = "⚠️ Tes séances n'ont pas pu être lues. Une copie est gardée sur cet appareil : demande de l'aide avant d'ajouter des séances, ou restaure ta dernière sauvegarde dans Réglages.";
  }
  // Aperçu dans un cadre (ex. artefact Claude) : on montre des séances de démo si c'est vide
  if (FS.enApercu && D.seances.length === 0) {
    FS.ajouterSeances(D, FS.seancesDemo());
    D.profil.prenom = D.profil.prenom || "Champion";
    D.profil.taille_cm = D.profil.taille_cm || 150;
    try { sauver(); } catch (e) { /* stockage indisponible : l'aperçu marche quand même */ }
  }
  afficherAccueil();
  if (!FS.enApercu) accueillir();
  // Certains navigateurs (Bluefy) n'activent le Bluetooth qu'un peu après l'ouverture de la page
  setTimeout(() => { if (vueActuelle === "accueil") verifierBluetooth(); }, 1500);
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  // Demande au navigateur de ne pas effacer les données en cas de manque de place
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
})();
