/* Fonctionnement hors ligne : tous les fichiers de l'application sont gardés sur l'appareil.
   À chaque nouvelle version, changer VERSION pour que les téléphones reçoivent la mise à jour. */
const VERSION = "jardin-v1.1.0";
const FICHIERS = [
  "./", "index.html", "manifest.webmanifest", "css/app.css",
  "js/outils.js", "js/dialogue.js", "js/securite.js", "js/moteur.js", "js/points.js", "js/coach.js", "js/consignes-ia.js", "js/stockage.js", "js/agenda.js", "js/photos.js", "js/jardin-dessin.js", "js/parcours.js", "img/carte-1.jpg", "img/carte-piste.jpg", "img/vignette-aventure.jpg", "img/vignette-piste.jpg", "js/app.js",
  "fonts/poppins-regular.woff", "fonts/poppins-medium.woff", "fonts/poppins-bold.woff",
  "icons/sablier.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "icons/favicon-32.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k.startsWith("jardin-") && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).catch(() =>
      e.request.mode === "navigate" ? caches.match("index.html") : Response.error()))
  );
});
