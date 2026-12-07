// js/db.js — IndexedDB (con la libreria idb) para trabajar sin conexion.
//
//  Version 1 -> almacen "posts"       : el muro tal como se ve (copia local del feed)
//  Version 2 -> almacen "sync-posts"  : COLA de publicaciones hechas sin red (Background Sync)
//  Version 3 -> almacen "perfil"      : perfil del usuario ("usuario_activo")
//
// Este archivo lo cargan la pagina (index.html) y el Service Worker (importScripts),
// asi el esquema vive en un solo lugar.

const DB_NAME = "migajas-db";
const DB_VERSION = 3;
const STORE_POSTS = "posts";
const STORE_SYNC = "sync-posts";
const STORE_PERFIL = "perfil";
const PERFIL_ID = "usuario_activo";

// Crea los almacenes que falten (sirve igual para instalaciones nuevas y para subir de version).
function crearAlmacenes(db) {
  if (!db.objectStoreNames.contains(STORE_POSTS)) {
    db.createObjectStore(STORE_POSTS, { keyPath: "id" });
  }
  if (!db.objectStoreNames.contains(STORE_SYNC)) {
    db.createObjectStore(STORE_SYNC, { keyPath: "id" });
    console.log('[IndexedDB] Almacén de sincronización "sync-posts" creado.');
  }
  if (!db.objectStoreNames.contains(STORE_PERFIL)) {
    db.createObjectStore(STORE_PERFIL, { keyPath: "id" });
    console.log('[IndexedDB] Almacén "perfil" creado.');
  }
}

const dbPromise = idb.openDB(DB_NAME, DB_VERSION, { upgrade: crearAlmacenes });

// ---------- Feed local ("posts") ----------
async function guardarPost(post) {
  const db = await dbPromise;
  await db.put(STORE_POSTS, post);
}

async function guardarPosts(lista) {
  const db = await dbPromise;
  const tx = db.transaction(STORE_POSTS, "readwrite");
  await Promise.all(lista.map(p => tx.store.put(p)));
  await tx.done;
}

async function obtenerPosts() {
  const db = await dbPromise;
  return db.getAll(STORE_POSTS);
}

async function obtenerPost(id) {
  const db = await dbPromise;
  return db.get(STORE_POSTS, id);
}

async function eliminarPost(id) {
  const db = await dbPromise;
  await db.delete(STORE_POSTS, id);
}

// ---------- Cola de sincronizacion ("sync-posts") ----------
async function guardarEnColaSync(post) {
  const db = await dbPromise;
  await db.put(STORE_SYNC, post);
  console.log("[DB] Post encolado en sync-posts:", post.id);
}

async function obtenerColaSync() {
  const db = await dbPromise;
  return db.getAll(STORE_SYNC);
}

async function quitarDeColaSync(id) {
  const db = await dbPromise;
  await db.delete(STORE_SYNC, id);
}

async function contarColaSync() {
  const db = await dbPromise;
  return db.count(STORE_SYNC);
}

// ---------- Perfil ("perfil") ----------
async function guardarPerfil(perfil) {
  const db = await dbPromise;
  await db.put(STORE_PERFIL, { ...perfil, id: PERFIL_ID });
}

async function obtenerPerfil() {
  const db = await dbPromise;
  return db.get(STORE_PERFIL, PERFIL_ID);
}
