/* FootStats — service worker : garde une copie de l'appli pour qu'elle
 * fonctionne sans Internet (au stade, par exemple).
 * IMPORTANT : à chaque modification de l'appli, changer le numéro ci-dessous
 * pour que les téléphones téléchargent la nouvelle version. */
const CACHE = "footstats-1.3.1";
const FICHIERS = [
  "./", "index.html", "css/style.css", "manifest.webmanifest",
  "js/config.js", "js/stockage.js", "js/calculs.js", "js/microbit.js", "js/graphiques.js", "js/app.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"
];
const DELAI_RESEAU = 3000; // ms : au-delà (réseau lent au stade), on prend la copie locale

self.addEventListener("install", e => {
  // cache: "reload" = aller chercher les vrais nouveaux fichiers, pas d'anciennes copies du navigateur
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k.startsWith("footstats-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord (pour avoir les mises à jour), copie locale si pas de réseau ou réseau trop lent
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Les vidéos sont trop lourdes pour la copie locale, et se lisent par morceaux : on n'y touche pas
  if (url.pathname.includes("/videos/") || e.request.headers.has("range")) return;
  e.respondWith(repondre(e));
});

async function repondre(e) {
  const reseau = fetch(e.request).then(r => {
    // On ne garde que les bonnes réponses : pas les erreurs, ni la page de connexion d'un Wi-Fi public
    if (r.ok && !r.redirected && r.type === "basic") {
      const copie = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copie)).catch(() => {});
    }
    return r;
  });
  e.waitUntil(reseau.catch(() => {})); // laisse finir le téléchargement même si on a déjà répondu
  const lent = new Promise((_, ko) => setTimeout(() => ko(new Error("réseau lent")), DELAI_RESEAU));
  try {
    const r = await Promise.race([reseau, lent]);
    if (r.ok) return r;
    return await caches.match(e.request, { ignoreSearch: true }) || r;
  } catch (err) {
    return await caches.match(e.request, { ignoreSearch: true }) || reseau;
  }
}
