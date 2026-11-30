// Estrategia: precache del App Shell, red primero para páginas, caché primero para estáticos
// v2: rediseño "pro" con las 5 vistas (inicio, juego, ranking, progreso, acerca)
const CACHE = "josh-panes-v5";
const SHELL = ["./", "index.html", "styles.css", "app.js", "manifest.json", "offline.html",
  "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") {
    e.respondWith(fetch(e.request).catch(() => caches.match("index.html").then(r => r || caches.match("offline.html"))));
    return;
  }
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copia = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copia));
    return res;
  }).catch(() => caches.match("offline.html"))));
});
