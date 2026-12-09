/**
 * FootStats — programme micro:bit V2
 * ----------------------------------
 * Le micro:bit se porte dans une pochette au bas du dos (ceinture de running
 * ou brassière type "GPS" des pros). Il compte, pendant une séance :
 *   - les pas (et dans quelle allure : marche, course, sprint)
 *   - les sprints (nombre et durée du plus long)
 *   - les efforts explosifs (accélérations très fortes : démarrages, duels, frappes)
 *   - les sauts (têtes, duels aériens)
 *   - le temps passé dans chaque zone d'intensité
 *   - le pas minute par minute (pour la courbe de la séance)
 *
 * MODE FRAPPES : le micro:bit est attaché à la cheville (côté extérieur, au-dessus
 * de la chaussure). Chaque frappe donne un "indice de frappe" de 0 à 100. C'est une
 * mesure RELATIVE (pour se comparer à soi-même), pas une vitesse en km/h : le
 * micro:bit ne mesure pas au-delà de 8 g et une frappe dépasse largement ça.
 *
 * Utilisation :
 *   Boutons A+B     : changer de mode (hors séance) : M = match/entraînement, F = frappes
 *   Bouton A        : démarrer / arrêter une séance (ou une série de frappes)
 *   Bouton B        : afficher le nombre de pas (mode M) ou de frappes (mode F)
 *   Appli FootStats : bouton "Récupérer les séances" (Bluetooth)
 *
 * Chaque séance est enregistrée dans la mémoire flash du micro:bit (extension
 * datalogger) : elle n'est PAS perdue quand on éteint ou qu'on retire les piles.
 * On peut la récupérer :
 *   - en Bluetooth avec l'appli FootStats (le plus simple) ;
 *   - ou en USB sur un ordinateur : fichier MY_DATA.HTM > "Download" (CSV),
 *     puis "Importer un fichier CSV" dans l'appli.
 *
 * Extensions MakeCode nécessaires : "bluetooth" et "datalogger".
 * Réglage du projet : "No Pairing Required" (voir microbit/README.md).
 *
 * Tous les seuils sont regroupés ci-dessous : c'est là qu'on ajuste si les
 * comptages semblent faux (voir docs/GUIDE-DEVELOPPEUR.md, section Calibrage).
 */

// ===================== RÉGLAGES (à ajuster) =====================
const SEUIL_PAS_HAUT = 1450     // mg : un pas est compté quand on passe au-dessus...
const SEUIL_PAS_BAS = 1100      // mg : ...après être redescendu sous cette valeur
const ECART_PAS_MIN = 230       // ms : pas plus d'un pas tous les 230 ms (≈ 4,3 pas/s)
const SEUIL_EFFORT = 3200       // mg : accélération considérée comme "effort explosif"
const ECART_EFFORT_MIN = 800    // ms : un seul effort compté par période de 800 ms
const SEUIL_APESANTEUR = 400    // mg : en l'air pendant un saut, l'accélération chute
const DUREE_SAUT_MIN = 120      // ms : temps minimum "en l'air" pour compter un saut
const DUREE_SAUT_MAX = 900      // ms : au-delà, ce n'est pas un saut (chute du boîtier...)
const CADENCE_MARCHE = 1.0      // pas/s : en dessous = repos
const CADENCE_COURSE = 2.3      // pas/s : au-dessus = course
const CADENCE_SPRINT = 3.2      // pas/s : au-dessus = sprint
const DUREE_SPRINT_MIN = 2      // s : un sprint doit durer au moins 2 s pour compter
// Mode frappes (micro:bit à la cheville)
const SEUIL_DEBUT_FRAPPE = 6000 // mg : début possible d'une frappe
const SEUIL_FORT = 7500         // mg : proche du maximum mesurable (8000 mg)
const MESURES_FORTES_MIN = 3    // une vraie frappe reste "très forte" sur au moins 3 mesures
const FENETRE_FRAPPE = 250      // ms : durée analysée après le début de la frappe
const ECART_FRAPPE_MIN = 1500   // ms : une seule frappe comptée toutes les 1,5 s
const ECHELLE_FRAPPE = 1100     // divise la somme des accélérations pour obtenir 0 à 100
// ================================================================

const COLONNES = [
    "id", "duree_s", "pas", "pas_marche", "pas_course", "pas_sprint",
    "sprints", "sprint_max_s", "efforts", "sauts",
    "s_repos", "s_marche", "s_course", "s_sprint", "pic_mg", "minutes",
    "mode", "frappes"
]

let enCours = false
let modeFrappes = false   // false = M (match/entraînement), true = F (frappes)
let frappes: number[] = []
let finFenetre = 0
let sommeFrappe = 0
let mesuresFortes = 0
let derniereFrappe = 0
// Identifiant tiré au hasard pour chaque séance : l'appli s'en sert pour ne
// jamais importer deux fois la même séance.
let idSeance = 0
let debut = 0
let pas = 0
let pasMarche = 0
let pasCourse = 0
let pasSprint = 0
let sprints = 0
let sprintMax = 0
let sprintActuel = 0
let enSprint = false
let efforts = 0
let sauts = 0
let sRepos = 0
let sMarche = 0
let sCourse = 0
let sSprint = 0
let picMax = 0
let parMinute: number[] = []
let pasCetteMinute = 0
let pasDernieres3s: number[] = [0, 0, 0]
let pasCetteSeconde = 0
let zoneActuelle = 0 // 0 repos, 1 marche, 2 course, 3 sprint

let dernierPas = 0
let dernierEffort = 0
let auDessus = false
let debutApesanteur = 0
let derniereSeconde = 0
let derniereMinute = 0

let dernierResume = 0
let connecte = false
let occupe = false

input.setAccelerometerRange(AcceleratorRange.EightG)
bluetooth.startUartService()
datalogger.includeTimestamp(FlashLogTimeStampFormat.None)
datalogger.setColumns(COLONNES)
basic.showString("M")
basic.showIcon(IconNames.Yes)

function remiseAZero() {
    pas = 0; pasMarche = 0; pasCourse = 0; pasSprint = 0
    sprints = 0; sprintMax = 0; sprintActuel = 0; enSprint = false
    efforts = 0; sauts = 0
    sRepos = 0; sMarche = 0; sCourse = 0; sSprint = 0
    picMax = 0
    parMinute = []
    frappes = []
    finFenetre = 0
    pasCetteMinute = 0
    pasDernieres3s = [0, 0, 0]
    pasCetteSeconde = 0
    zoneActuelle = 0
    debutApesanteur = 0
}

function demarrer() {
    remiseAZero()
    idSeance = randint(100000, 999999)
    debut = control.millis()
    derniereSeconde = debut
    derniereMinute = debut
    enCours = true
    basic.showNumber(3); basic.showNumber(2); basic.showNumber(1)
    basic.showIcon(modeFrappes ? IconNames.Target : IconNames.Diamond)
}

function arreter() {
    enCours = false
    if (enSprint) terminerSprint()
    parMinute.push(pasCetteMinute)
    const duree = Math.idiv(control.millis() - debut, 1000)
    dernierResume = pas
    const valeurs = [idSeance, duree, pas, pasMarche, pasCourse, pasSprint,
        sprints, sprintMax, efforts, sauts, sRepos, sMarche, sCourse, sSprint, picMax]
    const ligne: datalogger.ColumnValue[] = []
    for (let i = 0; i < valeurs.length; i++) {
        ligne.push(datalogger.createCV(COLONNES[i], valeurs[i]))
    }
    // Courbe minute par minute, séparée par des ";" (la virgule sépare les colonnes)
    ligne.push(datalogger.createCV("minutes", parMinute.join(";")))
    ligne.push(datalogger.createCV("mode", modeFrappes ? "F" : "M"))
    ligne.push(datalogger.createCV("frappes", frappes.join(";")))
    datalogger.logData(ligne)
    basic.showIcon(IconNames.Yes)
    basic.showNumber(modeFrappes ? frappes.length : pas)
    basic.showIcon(IconNames.Yes)
}

function terminerSprint() {
    enSprint = false
    if (sprintActuel >= DUREE_SPRINT_MIN) {
        sprints += 1
        if (sprintActuel > sprintMax) sprintMax = sprintActuel
    }
    sprintActuel = 0
}

// Appelé une fois par seconde pendant la séance
function chaqueSeconde() {
    pasDernieres3s.shift()
    pasDernieres3s.push(pasCetteSeconde)
    pasCetteSeconde = 0
    const cadence = (pasDernieres3s[0] + pasDernieres3s[1] + pasDernieres3s[2]) / 3
    if (cadence >= CADENCE_SPRINT) zoneActuelle = 3
    else if (cadence >= CADENCE_COURSE) zoneActuelle = 2
    else if (cadence >= CADENCE_MARCHE) zoneActuelle = 1
    else zoneActuelle = 0

    if (zoneActuelle == 3) { sSprint += 1 }
    else if (zoneActuelle == 2) { sCourse += 1 }
    else if (zoneActuelle == 1) { sMarche += 1 }
    else { sRepos += 1 }

    if (zoneActuelle == 3) {
        enSprint = true
        sprintActuel += 1
    } else if (enSprint) {
        terminerSprint()
    }
}

// Boucle de mesure (~60 mesures par seconde), tourne en arrière-plan
control.inBackground(function () {
    while (true) {
        if (enCours) {
            const t = control.millis()
            const a = input.acceleration(Dimension.Strength)
            if (a > picMax) picMax = a

            // Pas : la courbe passe au-dessus du seuil haut après être passée sous le seuil bas
            if (!auDessus && a > SEUIL_PAS_HAUT && t - dernierPas > ECART_PAS_MIN) {
                auDessus = true
                dernierPas = t
                pas += 1
                pasCetteSeconde += 1
                pasCetteMinute += 1
                if (zoneActuelle == 3) pasSprint += 1
                else if (zoneActuelle == 2) pasCourse += 1
                else pasMarche += 1
            } else if (auDessus && a < SEUIL_PAS_BAS) {
                auDessus = false
            }

            // Efforts explosifs
            if (a > SEUIL_EFFORT && t - dernierEffort > ECART_EFFORT_MIN) {
                efforts += 1
                dernierEffort = t
            }

            // Sauts : une phase "en apesanteur" de durée plausible
            if (a < SEUIL_APESANTEUR) {
                if (debutApesanteur == 0) debutApesanteur = t
            } else if (debutApesanteur != 0) {
                const enLAir = t - debutApesanteur
                if (enLAir >= DUREE_SAUT_MIN && enLAir <= DUREE_SAUT_MAX) sauts += 1
                debutApesanteur = 0
            }

            // Frappes : on analyse 250 ms après un pic très fort
            if (modeFrappes) {
                if (finFenetre == 0 && a > SEUIL_DEBUT_FRAPPE && t - derniereFrappe > ECART_FRAPPE_MIN) {
                    finFenetre = t + FENETRE_FRAPPE
                    sommeFrappe = 0
                    mesuresFortes = 0
                }
                if (finFenetre != 0) {
                    sommeFrappe += Math.max(0, a - 1000)
                    if (a > SEUIL_FORT) mesuresFortes += 1
                    if (t >= finFenetre) {
                        finFenetre = 0
                        if (mesuresFortes >= MESURES_FORTES_MIN) {
                            const indice = Math.min(100, Math.round(sommeFrappe / ECHELLE_FRAPPE))
                            frappes.push(indice)
                            derniereFrappe = t
                            led.plotBarGraph(indice, 100) // affichage rapide, ne bloque pas la mesure
                        }
                    }
                }
            }

            if (t - derniereSeconde >= 1000) {
                derniereSeconde += 1000
                chaqueSeconde()
            }
            if (t - derniereMinute >= 60000) {
                derniereMinute += 60000
                parMinute.push(pasCetteMinute)
                pasCetteMinute = 0
            }
        }
        basic.pause(15)
    }
})

input.onButtonPressed(Button.A, function () {
    if (enCours) arreter()
    else demarrer()
})

input.onButtonPressed(Button.AB, function () {
    if (enCours) return
    modeFrappes = !modeFrappes
    basic.showString(modeFrappes ? "F" : "M")
    basic.showIcon(IconNames.Yes)
})

input.onButtonPressed(Button.B, function () {
    if (enCours) {
        basic.showNumber(modeFrappes ? frappes.length : pas)
        basic.showIcon(modeFrappes ? IconNames.Target : IconNames.Diamond)
    } else {
        basic.showNumber(dernierResume)
        basic.showIcon(connecte ? IconNames.Happy : IconNames.Yes)
    }
})

// ===================== BLUETOOTH (UART) =====================
// Protocole texte, une ligne par message (voir docs/GUIDE-DEVELOPPEUR.md).
// L'appli envoie "SYNC" : le micro:bit renvoie toutes les séances, puis "END".
// L'appli envoie "CLEAR" : le micro:bit vide sa mémoire (après sauvegarde réussie).
bluetooth.onBluetoothConnected(function () {
    connecte = true
    if (!enCours) basic.showIcon(IconNames.Happy)
})

bluetooth.onBluetoothDisconnected(function () {
    connecte = false
    if (!enCours) basic.showIcon(IconNames.Yes)
})

// Envoie un texte en petits morceaux (un paquet Bluetooth = 20 octets max)
function envoyer(texte: string) {
    let i = 0
    while (i < texte.length) {
        bluetooth.uartWriteString(texte.substr(i, 18))
        i += 18
    }
    bluetooth.uartWriteString("\n")
}

bluetooth.onUartDataReceived(serial.delimiters(Delimiters.NewLine), function () {
    const commande = bluetooth.uartReadUntil(serial.delimiters(Delimiters.NewLine))
    if (occupe) return
    occupe = true
    if (commande.indexOf("SYNC") >= 0) {
        // 1re ligne du journal = les titres des colonnes, puis une ligne par séance
        const total = datalogger.getNumberOfRows()
        envoyer("N|" + Math.max(0, total - 1) + "|" + (enCours ? 1 : 0))
        if (total > 0) envoyer("H|" + datalogger.getRows(0, 1).split("\n")[0])
        let r = 1
        while (r < total) {
            const n = Math.min(4, total - r)
            const lot = datalogger.getRows(r, n).split("\n")
            for (const l of lot) {
                if (l.length > 0) envoyer("R|" + l)
            }
            r += n
        }
        envoyer("END")
    } else if (commande.indexOf("CLEAR") >= 0) {
        datalogger.deleteLog()
        datalogger.setColumns(COLONNES)
        envoyer("CLEARED")
        basic.showIcon(IconNames.Happy)
    }
    occupe = false
})
