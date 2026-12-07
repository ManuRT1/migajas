// service-worker.js — Service Worker de Migajas
//  1) Cache del App Shell (la app abre sin internet)
//  2) Background Sync: vacia la cola "sync-posts" de IndexedDB hacia Cloud Firestore
//     cuando regresa la conexion (evento "sync").

// Libreria idb (copia local, para que tambien cargue sin red) + esquema de IndexedDB (db.js)
importScripts("js/idb.js", "js/db.js");

// ====== CONFIGURACION ======
const FIREBASE_PROJECT_ID = "migajas-99d8b";            // <-- tu proyecto de Firebase
const FIRESTORE_POSTS_URL =
  `https://firestore.googleapis.com/v1/projects/${FIREBASE_PROJECT_ID}/databases/(default)/documents/posts`;
const TAG_SYNC = "sync-firebase-posts";                  // misma etiqueta que registra app.js

const CACHE = "josh-panes-v14";
const SHELL = [
  "./", "index.html", "styles.css", "app.js", "manifest.json", "offline.html",
  "js/idb.js", "js/db.js", "js/firebase-config.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png",
  "img/logo_migajas.webp", "img/nivel1_industrial.webp", "img/nivel2_catedral.webp",
  "img/logo_kamalon.webp", "img/enemigo_perro.png", "img/enemigo_cuervo.png",
  "img/jefe_perro.png", "img/icono_concha.png", "img/josh.png", "img/pan.png"
];

// ---------------------------------------------------------------- INSTALL
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

// ---------------------------------------------------------------- ACTIVATE
self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

// ---------------------------------------------------------------- FETCH
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;

  // SDK de Firebase (modulos de gstatic): se guardan para que la app arranque con
  // Firestore tambien sin conexion (cache primero, estos archivos llevan version en la URL).
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    e.respondWith(
      caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
        if (r && r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return r;
      }))
    );
    return;
  }

  // APIs de Google / Firebase y cualquier sitio externo: NO interceptar
  const esExterna =
    url.hostname.includes("googleapis.com") ||
    url.hostname.includes("firebaseio.com") ||
    url.hostname.includes("gstatic.com") ||
    url.hostname.includes("google.com");
  if (url.origin !== self.location.origin || esExterna) return;

  // Red primero (tus cambios se ven al instante), cache de respaldo sin conexion
  e.respondWith(
    fetch(e.request)
      .then(r => {
        if (r && r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
        return r;
      })
      .catch(() =>
        caches.match(e.request).then(r =>
          r || (e.request.mode === "navigate" ? caches.match("offline.html") : undefined)
        )
      )
  );
});

// ---------------------------------------------------------------- BACKGROUND SYNC
// El navegador dispara "sync" cuando vuelve la red (o desde DevTools > Application >
// Service Workers > Sync, escribiendo la etiqueta "sync-firebase-posts").
self.addEventListener("sync", event => {
  console.log("[SW] Evento Sync disparado:", event.tag);
  if (event.tag === TAG_SYNC) {
    event.waitUntil(sincronizarPostsConFirestore());
  }
});

// Respaldo para navegadores sin SyncManager (Safari / Firefox): la pagina nos pide vaciar la cola.
self.addEventListener("message", event => {
  if (event.data && event.data.tipo === "vaciar-cola") {
    console.log("[SW] La pagina pidio vaciar la cola manualmente.");
    event.waitUntil(sincronizarPostsConFirestore().catch(err => console.warn("[SW-Sync]", err.message)));
  }
});

async function sincronizarPostsConFirestore() {
  try {
    const db = await idb.openDB(DB_NAME, DB_VERSION, { upgrade: crearAlmacenes });
    const pendientes = await db.getAll(STORE_SYNC);

    if (pendientes.length === 0) {
      console.log("[SW-Sync] No hay publicaciones pendientes en la cola local.");
      return;
    }
    console.log(`[SW-Sync] Sincronizando ${pendientes.length} publicación(es) pendiente(s)...`);

    let enviados = 0;
    for (const post of pendientes) {
      // Formato de la API REST de Firestore. documentId = el mismo id local:
      // si el post ya existia en la nube (409) se considera enviado y no se duplica.
      const cuerpo = {
        fields: {
          autor: { stringValue: post.autor },
          contenido: { stringValue: post.contenido },
          fecha: { timestampValue: post.fecha || new Date().toISOString() }
        }
      };

      const respuesta = await fetch(`${FIRESTORE_POSTS_URL}?documentId=${encodeURIComponent(post.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cuerpo)
      });

      if (respuesta.ok || respuesta.status === 409) {
        console.log(`[SW-Sync] ¡Éxito! Documento ${post.id} en Firestore (HTTP ${respuesta.status}).`);

        // 1) Fuera de la cola offline "sync-posts"
        await db.delete(STORE_SYNC, post.id);

        // 2) En el feed local deja de estar "Pendiente de red"
        const local = await db.get(STORE_POSTS, post.id);
        if (local) { local.pendiente = false; await db.put(STORE_POSTS, local); }

        enviados++;
        console.log(`[SW-Sync] Publicación ${post.id} retirada de la cola offline.`);
      } else {
        const detalle = await respuesta.text();
        console.error("[SW-Sync] Error devuelto por Firestore REST API:", respuesta.status, detalle);
        // Al lanzar el error el navegador reintenta el sync mas tarde
        throw new Error("Fallo al sincronizar con Firestore (HTTP " + respuesta.status + ")");
      }
    }

    console.log("[SW-Sync] Cola offline vaciada y sincronizada con éxito.");
    await avisarALasPaginas({ tipo: "sync-completo", enviados });
  } catch (error) {
    console.error("[SW-Sync] Fallo en el proceso de sincronización:", error);
    throw error; // permite al navegador reintentar si la red fallo
  }
}

async function avisarALasPaginas(mensaje) {
  const paginas = await self.clients.matchAll({ includeUncontrolled: true, type: "window" });
  paginas.forEach(p => p.postMessage(mensaje));
}
