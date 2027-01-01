/* FootStats — connexion Bluetooth avec le micro:bit (Web Bluetooth + service UART).
 *
 * Protocole (texte, une ligne par message, voir docs/GUIDE-DEVELOPPEUR.md) :
 *   appli → micro:bit : "SYNC"   demande toutes les séances enregistrées
 *   micro:bit → appli : "N|<nombre>|<séance en cours 0/1>"
 *                        "H|<titres des colonnes séparés par des virgules>"
 *                        "R|<valeurs séparées par des virgules>"  (une par séance)
 *                        "END"
 *   appli → micro:bit : "CLEAR"  vide la mémoire du micro:bit → répond "CLEARED"
 *
 * Chaque échange ouvre une connexion puis la referme : le micro:bit redevient
 * ainsi visible pour un autre appareil (la tablette après le téléphone).
 */
(function () {
  // UUID du service UART du micro:bit (identiques pour tous les micro:bit)
  const UART_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  const UART_TX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e"; // micro:bit → appli
  const UART_RX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"; // appli → micro:bit

  const DELAI_CONNEXION = 20000; // ms
  const DELAI_REPONSE = 8000;    // ms sans rien recevoir avant d'abandonner

  // Vrai si l'appli tourne dans un cadre (aperçu) : le Bluetooth y est bloqué
  FS.enApercu = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  FS.bluetoothDisponible = function () {
    return !FS.enApercu && !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  };

  /* Explique pourquoi le Bluetooth n'est pas disponible sur cet appareil */
  FS.raisonSansBluetooth = function () {
    if (FS.enApercu) return "Ceci est un aperçu avec des séances de démo : le Bluetooth et les téléchargements ne marchent que dans l'appli installée.";
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) return "Sur iPhone et iPad, Safari ne sait pas parler au micro:bit. Ouvre l'appli dans « Bluefy », un navigateur gratuit de l'App Store.";
    if (!window.isSecureContext) return "Le Bluetooth ne marche que si l'adresse de l'appli commence par https://";
    return "Ce navigateur ne sait pas parler au micro:bit. Ouvre l'appli dans Chrome (Android ou ordinateur).";
  };

  /* Erreur avec un message déjà écrit pour le joueur */
  function erreur(message) { const e = new Error(message); e.pourJoueur = true; return e; }

  /* Transforme n'importe quelle erreur en phrase compréhensible */
  FS.messageErreurBluetooth = function (e) {
    if (e && e.pourJoueur) return e.message;
    if (e && e.name === "NotFoundError") return "Aucun micro:bit choisi. Allume-le, puis réessaie.";
    console.error(e);
    return "La connexion n'a pas marché. Rapproche le micro:bit, vérifie qu'il est allumé et que le Bluetooth est activé, puis réessaie.";
  };

  function avecDelai(promesse, ms, message) {
    let minuteur;
    const limite = new Promise((_, ko) => { minuteur = setTimeout(() => ko(erreur(message)), ms); });
    return Promise.race([promesse, limite]).finally(() => clearTimeout(minuteur));
  }

  /* Ouvre la connexion et renvoie { demander, fermer } */
  async function ouvrir(etat) {
    etat("Choisis « BBC micro:bit » dans la liste…");
    const appareil = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: "BBC micro:bit" }],
      optionalServices: [UART_SERVICE]
    });
    let tampon = "";     // morceau de ligne pas encore terminé
    let attente = null;  // échange en cours : { ligne(texte), echec(erreur) }

    appareil.addEventListener("gattserverdisconnected", () => {
      if (attente) attente.echec(erreur("La connexion a coupé. Rapproche le micro:bit et réessaie."));
    });
    const fermer = () => { try { if (appareil.gatt.connected) appareil.gatt.disconnect(); } catch (e) { /* déjà coupée */ } };

    try {
      etat("Connexion…");
      const rx = await avecDelai((async () => {
        const serveur = await appareil.gatt.connect();
        const service = await serveur.getPrimaryService(UART_SERVICE);
        const tx = await service.getCharacteristic(UART_TX);
        const versCarte = await service.getCharacteristic(UART_RX);
        tx.addEventListener("characteristicvaluechanged", e => {
          tampon += new TextDecoder().decode(e.target.value);
          let i;
          while ((i = tampon.indexOf("\n")) >= 0) {
            const ligne = tampon.slice(0, i).replace(/\r$/, "");
            tampon = tampon.slice(i + 1);
            if (attente && ligne) attente.ligne(ligne);
          }
        });
        await tx.startNotifications();
        return versCarte;
      })(), DELAI_CONNEXION, "Le micro:bit met trop de temps à répondre. Éteins-le, rallume-le, puis réessaie.");

      /* Envoie une commande et renvoie les lignes reçues jusqu'à la ligne `fin` */
      const demander = (commande, fin) => new Promise((ok, ko) => {
        const lignes = [];
        let minuteur;
        const terminer = (suite, valeur) => { clearTimeout(minuteur); attente = null; suite(valeur); };
        const relancer = () => {
          clearTimeout(minuteur);
          minuteur = setTimeout(() => terminer(ko, erreur(lignes.length
            ? "Le transfert s'est arrêté en route. Rapproche le micro:bit et réessaie."
            : "Le micro:bit ne répond pas. Vérifie qu'il a bien le programme FootStats.")), DELAI_REPONSE);
        };
        attente = {
          ligne: l => { lignes.push(l); if (l === fin) terminer(ok, lignes); else relancer(); },
          echec: e => terminer(ko, e)
        };
        relancer();
        rx.writeValue(new TextEncoder().encode(commande + "\n")).catch(e => { if (attente) attente.echec(e); });
      });
      return { demander, fermer };
    } catch (e) {
      fermer();
      throw e;
    }
  }

  /* Transforme les lignes reçues en séances.
   * `complet` est faux s'il manque une séance ou un morceau de séance. */
  function lireReponse(lignes) {
    let entetes = null, enCours = false, annoncees = null, recues = 0, complet = true;
    const seances = [];
    for (const l of lignes) {
      if (l.startsWith("N|")) {
        const [, nombre, cours] = l.split("|");
        annoncees = Number(nombre);
        enCours = cours === "1";
      } else if (l.startsWith("H|")) entetes = l.slice(2).split(",").map(h => h.trim());
      else if (l.startsWith("R|")) {
        recues++;
        const valeurs = l.slice(2).split(",");
        if (!entetes || !ligneEntiere(entetes, valeurs)) { complet = false; continue; }
        const s = FS.seanceDepuisLigne(entetes, valeurs);
        if (s) seances.push(s);
      }
    }
    if (annoncees === null || annoncees !== recues) complet = false;
    return { seances, enCours, complet };
  }

  function ligneEntiere(entetes, valeurs) {
    if (valeurs.length > entetes.length) return false;
    const iMode = entetes.indexOf("mode");
    if (iMode < 0) return valeurs.length === entetes.length;
    // La dernière colonne (frappes) peut manquer quand elle est vide, mais le mode doit être là
    const mode = (valeurs[iMode] || "").trim();
    return mode === "M" || (mode === "F" && valeurs.length === entetes.length);
  }

  /* Récupère toutes les séances du micro:bit. `etat` affiche la progression. */
  FS.synchroniser = async function (etat) {
    const lien = await ouvrir(etat);
    try {
      etat("Récupération des séances…");
      return lireReponse(await lien.demander("SYNC", "END"));
    } finally { lien.fermer(); }
  };

  /* Vide la mémoire du micro:bit, mais seulement après avoir tout récupéré.
   * `ranger(seances)` doit enregistrer les séances et renvoyer true si c'est réussi. */
  FS.viderMicrobit = async function (etat, ranger) {
    const lien = await ouvrir(etat);
    try {
      etat("Je récupère d'abord les séances…");
      const r = lireReponse(await lien.demander("SYNC", "END"));
      const range = ranger(r.seances);
      if (!range) throw erreur("Impossible d'enregistrer sur cet appareil. Par sécurité, le micro:bit n'a pas été vidé.");
      if (!r.complet) throw erreur("Je n'ai pas réussi à tout lire. Par sécurité, le micro:bit n'a pas été vidé. Réessaie.");
      if (r.enCours) throw erreur("Une séance est en cours sur le micro:bit. Arrête-la avec le bouton A, puis recommence.");
      etat("Je vide la mémoire…");
      await new Promise(ok => setTimeout(ok, 400)); // laisse le micro:bit finir son envoi
      await lien.demander("CLEAR", "CLEARED");
    } finally { lien.fermer(); }
  };
})();
