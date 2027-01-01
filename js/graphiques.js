/* FootStats — graphiques en SVG, sans bibliothèque externe (marche hors ligne).
 *  - FS.barres(...)  : barres par semaine/mois, empilées match + entraînement
 *  - FS.courbe(...)  : pas minute par minute d'une séance
 * Les couleurs viennent des variables CSS (--serie-match, --serie-entrainement).
 */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  function el(nom, attrs, parent) {
    const e = document.createElementNS(NS, nom);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function graduation(max) {
    if (!max || max <= 0) return { max: 1, pas: 0.25 };
    const brut = max / 4;
    const p = Math.pow(10, Math.floor(Math.log10(brut)));
    const n = brut / p;
    const pas = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
    return { max: Math.ceil(max / pas) * pas, pas };
  }

  const bulle = () => document.getElementById("infobulle");
  function montrerBulle(evt, html) {
    const b = bulle();
    b.innerHTML = html;
    b.hidden = false;
    const r = b.getBoundingClientRect();
    let x = evt.clientX + 12, y = evt.clientY - r.height - 12;
    if (x + r.width > window.innerWidth - 8) x = evt.clientX - r.width - 12;
    if (y < 8) y = evt.clientY + 16;
    b.style.left = x + "px";
    b.style.top = y + "px";
  }
  function cacherBulle() { bulle().hidden = true; }
  // Au doigt, la bulle reste affichée jusqu'au prochain appui ou défilement
  const finSurvol = (evt, suite) => { if (evt.pointerType !== "touch") { cacherBulle(); if (suite) suite(); } };
  document.addEventListener("pointerdown", cacherBulle, { capture: true, passive: true });
  document.addEventListener("scroll", cacherBulle, { passive: true });

  /**
   * conteneur : élément HTML
   * libelles  : [texte de l'axe X]
   * series    : [{ nom, classe, valeurs: [] }] empilées dans l'ordre
   * format    : fonction(valeur) → texte
   */
  FS.barres = function (conteneur, libelles, series, format, titre) {
    conteneur.innerHTML = "";
    if (!libelles.length) {
      conteneur.innerHTML = '<p class="vide">Pas encore de données.</p>';
      return;
    }
    const L = Math.max(320, conteneur.clientWidth || 600), H = 240;
    const m = { h: 12, d: 8, b: 28, g: 44 };
    const totaux = libelles.map((_, i) => series.reduce((a, s) => a + (s.valeurs[i] || 0), 0));
    const g = graduation(Math.max(...totaux));
    const svg = el("svg", { viewBox: `0 0 ${L} ${H}`, class: "svg-graph", role: "img", "aria-label": titre || "Graphique en barres" }, conteneur);
    const y = v => m.h + (H - m.h - m.b) * (1 - v / g.max);

    // Grille et axe Y (discrets)
    for (let v = 0; v <= g.max + 1e-9; v += g.pas) {
      el("line", { x1: m.g, x2: L - m.d, y1: y(v), y2: y(v), class: v === 0 ? "axe" : "grille" }, svg);
      const t = el("text", { x: m.g - 6, y: y(v) + 4, class: "graduation", "text-anchor": "end" }, svg);
      t.textContent = format(v, true);
    }

    const n = libelles.length;
    const largeurCase = (L - m.g - m.d) / n;
    const largeurBarre = Math.max(4, Math.min(28, largeurCase * 0.6));
    const tousLes = Math.ceil(n / Math.floor((L - m.g) / 56));

    libelles.forEach((lib, i) => {
      const cx = m.g + largeurCase * (i + 0.5);
      let base = 0;
      const couches = series.filter(s => s.valeurs[i] > 0);
      couches.forEach((s, k) => {
        const v = s.valeurs[i];
        const y0 = y(base), y1 = y(base + v);
        const dessus = k === couches.length - 1;
        const haut = Math.max(1, y0 - y1 - (k > 0 ? 2 : 0)); // 2px d'écart entre segments
        const r = dessus ? Math.min(4, largeurBarre / 2, haut) : 0;
        const x0 = cx - largeurBarre / 2, yh = y1;
        // rectangle arrondi seulement en haut
        const d = `M${x0},${yh + haut} V${yh + r} Q${x0},${yh} ${x0 + r},${yh} H${x0 + largeurBarre - r} Q${x0 + largeurBarre},${yh} ${x0 + largeurBarre},${yh + r} V${yh + haut} Z`;
        el("path", { d, class: "barre " + s.classe }, svg);
        base += v;
      });
      if (i % tousLes === 0 || (i === n - 1 && (n - 1) % tousLes >= Math.max(2, tousLes * 0.7))) {
        const t = el("text", { x: cx, y: H - 8, class: "graduation", "text-anchor": "middle" }, svg);
        t.textContent = lib;
      }
      // Zone de survol plus large que la barre
      const zone = el("rect", { x: cx - largeurCase / 2, y: m.h, width: largeurCase, height: H - m.h - m.b, class: "zone-survol" }, svg);
      const html = `<strong>${lib}</strong>` + series.map(s => `<div><span class="pastille ${s.classe}"></span>${s.nom} : ${format(s.valeurs[i])}</div>`).join("") +
        (series.length > 1 ? `<div class="total">Total : ${format(totaux[i])}</div>` : "");
      for (const evt of ["pointerdown", "pointermove"]) zone.addEventListener(evt, e => montrerBulle(e, html));
      zone.addEventListener("pointerleave", e => finSurvol(e));
    });
  };

  /* Courbe des pas minute par minute d'une séance */
  FS.courbe = function (conteneur, valeurs) {
    conteneur.innerHTML = "";
    if (!valeurs || valeurs.length < 2) return;
    const L = Math.max(300, conteneur.clientWidth || 500), H = 150;
    const m = { h: 18, d: 10, b: 24, g: 36 };
    const g = graduation(Math.max(...valeurs));
    const svg = el("svg", { viewBox: `0 0 ${L} ${H}`, class: "svg-graph", role: "img", "aria-label": "Pas par minute" }, conteneur);
    const x = i => m.g + (L - m.g - m.d) * i / (valeurs.length - 1);
    const y = v => m.h + (H - m.h - m.b) * (1 - v / g.max);
    for (let v = 0; v <= g.max + 1e-9; v += g.pas * 2) {
      el("line", { x1: m.g, x2: L - m.d, y1: y(v), y2: y(v), class: v === 0 ? "axe" : "grille" }, svg);
      const t = el("text", { x: m.g - 4, y: y(v) + 4, class: "graduation", "text-anchor": "end" }, svg);
      t.textContent = Math.round(v);
    }
    const titre = el("text", { x: m.g, y: 11, class: "graduation" }, svg);
    titre.textContent = "Pas par minute";
    const mi = (valeurs.length - 1) / 2;
    el("line", { x1: x(mi), x2: x(mi), y1: m.h, y2: H - m.b, class: "repere" }, svg);
    const tm = el("text", { x: x(mi) + 4, y: m.h + 10, class: "graduation" }, svg);
    tm.textContent = "mi-temps";
    el("path", { d: valeurs.map((v, i) => (i ? "L" : "M") + x(i).toFixed(1) + "," + y(v).toFixed(1)).join(" "), class: "ligne" }, svg);
    for (let i = 0; i < valeurs.length; i += Math.ceil(valeurs.length / 6)) {
      const t = el("text", { x: x(i), y: H - 6, class: "graduation", "text-anchor": "middle" }, svg);
      t.textContent = i + " min";
    }
    // Survol : réticule + bulle
    const curseur = el("line", { y1: m.h, y2: H - m.b, class: "reticule", visibility: "hidden" }, svg);
    const point = el("circle", { r: 4, class: "point", visibility: "hidden" }, svg);
    const zone = el("rect", { x: m.g, y: 0, width: L - m.g - m.d, height: H, class: "zone-survol" }, svg);
    const suivre = e => {
      const r = svg.getBoundingClientRect();
      const px = (e.clientX - r.left) * L / r.width;
      const i = Math.max(0, Math.min(valeurs.length - 1, Math.round((px - m.g) / (L - m.g - m.d) * (valeurs.length - 1))));
      curseur.setAttribute("x1", x(i)); curseur.setAttribute("x2", x(i)); curseur.setAttribute("visibility", "visible");
      point.setAttribute("cx", x(i)); point.setAttribute("cy", y(valeurs[i])); point.setAttribute("visibility", "visible");
      montrerBulle(e, `<strong>Minute ${i + 1}</strong><div>${valeurs[i]} pas</div>`);
    };
    for (const evt of ["pointerdown", "pointermove"]) zone.addEventListener(evt, suivre);
    zone.addEventListener("pointerleave", e => finSurvol(e, () => { curseur.setAttribute("visibility", "hidden"); point.setAttribute("visibility", "hidden"); }));
  };
})();
