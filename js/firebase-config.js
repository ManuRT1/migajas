// js/firebase-config.js
// Credenciales del proyecto de Firebase (Cloud Firestore + Authentication).
// Se carga ANTES que app.js desde index.html, y app.js las usa como variable global.
// OJO: la apiKey de Firebase para web no es un secreto; la seguridad real vive en las
// reglas de Firestore (ver LEEME-ENTREGA.md).
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCj9EFD35QoowMRU4qd9MPNnaew9LXS6Xw",
  authDomain: "migajas-99d8b.firebaseapp.com",
  projectId: "migajas-99d8b",
  storageBucket: "migajas-99d8b.firebasestorage.app",
  messagingSenderId: "625665267622",
  appId: "1:625665267622:web:7bc11c4f4c2cdde8fbe167"
};
