/* FootStats — service worker : garde une copie de l'appli pour qu'elle
 * fonctionne sans Internet (au stade, par exemple).
 * IMPORTANT : à chaque modification de l'appli, changer le numéro ci-dessous
 * pour que les téléphones téléchargent la nouvelle version. */
const CACHE = "footstats-1.2.0";
const FICHIERS = [
  "./", "index.html", "css/style.css", "manifest.webmanifest",
  "js/config.js", "js/stockage.js", "js/calculs.js", "js/microbit.js", "js/graphiques.js", "js/app.js",
  "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(cles => Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

// Réseau d'abord (pour avoir les mises à jour), copie locale si pas de réseau
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(r => {
      const copie = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copie));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
