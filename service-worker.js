const CACHE = "josh-panes-v12";
const SHELL = ["./", "index.html", "styles.css", "app.js", "manifest.json", "offline.html",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "img/logo_migajas.webp", "img/nivel1_industrial.webp", "img/nivel2_catedral.webp",
  "img/logo_kamalon.webp", "img/enemigo_perro.png", "img/enemigo_cuervo.png",
  "img/jefe_perro.png", "img/icono_concha.png", "img/josh.png", "img/pan.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Firebase / Google / cualquier API externa: NO interceptar
  const esExterna =
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("gstatic.com") ||
    url.hostname.includes("google.com");

  // Solo cacheamos GET de nuestro propio sitio
  if (e.request.method !== "GET" || url.origin !== self.location.origin || esExterna) {
    return; // sin respondWith => el navegador maneja la petición normal
  }

  // Estrategia: red primero (tus cambios se ven al instante), caché de respaldo sin conexión
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        if (r && r.ok) {
          const copia = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return r;
      })
      .catch(() =>
        caches.match(e.request).then((r) =>
          r || (e.request.mode === "navigate" ? caches.match("offline.html") : undefined)
        )
      )
  );
});
