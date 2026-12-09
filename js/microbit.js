/* FootStats — connexion Bluetooth avec le micro:bit (Web Bluetooth + service UART).
 *
 * Protocole (texte, une ligne par message, voir docs/GUIDE-DEVELOPPEUR.md) :
 *   appli → micro:bit : "SYNC"   demande toutes les séances enregistrées
 *   micro:bit → appli : "N|<nombre>|<séance en cours 0/1>"
 *                        "H|<titres des colonnes séparés par des virgules>"
 *                        "R|<valeurs séparées par des virgules>"  (une par séance)
 *                        "END"
 *   appli → micro:bit : "CLEAR"  vide la mémoire du micro:bit → répond "CLEARED"
 */
(function () {
  // UUID du service UART du micro:bit (identiques pour tous les micro:bit)
  const UART_SERVICE = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  const UART_TX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e"; // micro:bit → appli
  const UART_RX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"; // appli → micro:bit

  let appareil = null, rx = null, tx = null;
  let tampon = "";
  let auRecu = null; // fonction appelée pour chaque ligne reçue

  // Vrai si l'appli tourne dans un cadre (aperçu) : le Bluetooth y est bloqué
  FS.enApercu = (function () { try { return window.self !== window.top; } catch (e) { return true; } })();

  FS.bluetoothDisponible = function () {
    return !FS.enApercu && !!(navigator.bluetooth && navigator.bluetooth.requestDevice);
  };

  /* Explique pourquoi le Bluetooth n'est pas disponible sur cet appareil */
  FS.raisonSansBluetooth = function () {
    if (FS.enApercu) return "Ceci est un aperçu avec des séances de démo : le Bluetooth et les téléchargements ne marchent que dans l'appli installée.";
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if (ios) return "Sur iPhone et iPad, Safari ne sait pas parler au micro:bit en Bluetooth. Ouvre l'appli dans le navigateur gratuit « Bluefy » (App Store) : le Bluetooth y fonctionne.";
    if (!window.isSecureContext) return "Le Bluetooth ne marche que si l'appli est ouverte en https:// (voir le guide d'installation).";
    return "Ce navigateur ne gère pas le Bluetooth web. Utilise Chrome ou Edge (Android, ordinateur), ou importe le fichier CSV du micro:bit.";
  };

  async function connecter(etat) {
    if (appareil && appareil.gatt.connected && rx) return;
    etat("Recherche du micro:bit…");
    appareil = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: "BBC micro:bit" }],
      optionalServices: [UART_SERVICE]
    });
    appareil.addEventListener("gattserverdisconnected", () => { rx = null; tx = null; });
    etat("Connexion…");
    const serveur = await appareil.gatt.connect();
    const service = await serveur.getPrimaryService(UART_SERVICE);
    tx = await service.getCharacteristic(UART_TX);
    rx = await service.getCharacteristic(UART_RX);
    await tx.startNotifications();
    tx.addEventListener("characteristicvaluechanged", e => {
      tampon += new TextDecoder().decode(e.target.value);
      let i;
      while ((i = tampon.indexOf("\n")) >= 0) {
        const ligne = tampon.slice(0, i).replace(/\r$/, "");
        tampon = tampon.slice(i + 1);
        if (auRecu && ligne) auRecu(ligne);
      }
    });
  }

  async function envoyerCommande(cmd) {
    await rx.writeValue(new TextEncoder().encode(cmd + "\n"));
  }

  /* Attend les lignes jusqu'à ce que `fin(ligne)` soit vrai, ou le délai dépassé */
  function attendre(fin, delaiMs) {
    return new Promise((ok, ko) => {
      const lignes = [];
      let minuteur = setTimeout(() => { auRecu = null; ko(new Error("Le micro:bit ne répond pas. Vérifie qu'il a bien le programme FootStats.")); }, delaiMs);
      auRecu = ligne => {
        lignes.push(ligne);
        // chaque ligne reçue repousse le délai (gros transferts)
        clearTimeout(minuteur);
        minuteur = setTimeout(() => { auRecu = null; ko(new Error("Transfert interrompu.")); }, delaiMs);
        if (fin(ligne)) { clearTimeout(minuteur); auRecu = null; ok(lignes); }
      };
    });
  }

  /* Récupère toutes les séances du micro:bit. `etat` affiche la progression. */
  FS.synchroniser = async function (etat) {
    await connecter(etat);
    etat("Récupération des séances…");
    const attente = attendre(l => l === "END", 8000);
    await envoyerCommande("SYNC");
    const lignes = await attente;
    let entetes = null, enCours = false;
    const seances = [];
    for (const l of lignes) {
      if (l.startsWith("N|")) enCours = l.split("|")[2] === "1";
      else if (l.startsWith("H|")) entetes = l.slice(2).split(",");
      else if (l.startsWith("R|") && entetes) {
        const s = FS.seanceDepuisLigne(entetes, l.slice(2).split(","));
        if (s) seances.push(s);
      }
    }
    return { seances, enCours };
  };

  FS.viderMicrobit = async function (etat) {
    await connecter(etat);
    const attente = attendre(l => l === "CLEARED", 8000);
    await envoyerCommande("CLEAR");
    await attente;
  };

  FS.deconnecter = function () {
    if (appareil && appareil.gatt.connected) appareil.gatt.disconnect();
  };
})();
