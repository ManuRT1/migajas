// ============================================================================
//  Migajas - Josh y los Panes · PWA companera · app.js v0.9
//
//  NOVEDADES v1.0 (MURO DE LA COMUNIDAD, offline-first):
//   - Vista #muro: feed de publicaciones (coleccion "posts") que se lee primero de
//     IndexedDB y se mantiene en vivo con onSnapshot de Cloud Firestore.
//   - Publicar SIN conexion: queda en la cola "sync-posts" con la insignia
//     "Pendiente de red" y el Service Worker (service-worker.js) la envia con Background Sync.
//   - Boton de recarga con animacion, buscador reactivo y modal de perfil
//     (IndexedDB "perfil" -> registro "usuario_activo" + Firestore "perfiles").
//   - Firestore con cache persistente: ranking y muro tambien se leen sin red.
//   - La configuracion de Firebase vive ahora en js/firebase-config.js.
//
//  v0.9 (guardado de TODAS las partidas + Top 10 con fecha):
//   - Tu perfil: ahora muestra tus 10 MEJORES partidas de todos los tiempos
//     (ordenadas por puntos, con fecha, panes, nivel y medallas 1-2-3).
//     Antes eran las ultimas 10; ahora es un Top 10 real: Unity guarda TODAS
//     tus partidas (jugadores/{uid}/partidas) y aqui se leen las mejores.
//   - Conteo exacto de "partidas jugadas" con getCountFromServer (1 lectura;
//     antes se mostraba maximo 10 por el limite de la consulta).
//   - La curva de progreso sigue siendo cronologica y ahora usa sus propias
//     ultimas 12 partidas (el Top 10 y la curva piden ordenamientos distintos).
//   - FAQ actualizada: explica que se guardan todas las partidas.
//   - Service worker v13: version subida para refrescar la copia sin conexion.
//   - (v0.8 se conservaba: inicio animado, sin boton "Quiero jugar", jefe con
//     nivel de peligro, podio del ranking, video opcional, FAQ en Acerca.)
// ============================================================================

// FIREBASE_CONFIG viene de js/firebase-config.js (se carga antes que este archivo).
const FIREBASE_LISTO = !FIREBASE_CONFIG.apiKey.startsWith("PEGA_");

const estado = {
  ranking: [
    { nombre: "Josh", puntos: 480 }, { nombre: "Marco", puntos: 410 },
    { nombre: "Kevin", puntos: 350 }, { nombre: "Ana", puntos: 220 }
  ],
  progreso: { nivel: "Centro de Morelia", panes: 48, vidas: 2, puntos: 480 },
  fuente: "ejemplo",
  usuario: null,
  miScore: null,
  perfil: null,
  partidas: [],  // v0.9: TOP 10 por puntos (jugadores/{uid}/partidas)
  curva: [],     // v0.9: ultimas 12 partidas por fecha (para la grafica)
  totalPartidas: null, // v0.9: conteo exacto de TODAS tus partidas
  posts: [],          // v1.0: feed del muro (copia de IndexedDB)
  busqueda: "",       // v1.0: texto del buscador del muro
  perfilLocal: null,  // v1.0: registro "usuario_activo" de IndexedDB
  miPuesto: null,     // v1.1: tu puesto real en el ranking (aunque no estes en el top)
  rankingEn: 0,       // v1.1: cuando llego la ultima actualizacion del ranking
  rankingDeCache: false, // v1.1: true = el ranking viene de la copia guardada (sin red)
  cambiosRanking: null,  // v1.1: quien subio / sumo puntos / es nuevo (destellos)
  cambiosEn: 0,
  rkAnimado: false    // v1.1: la animacion de entrada del ranking ya corrio
};

const MUNDOS = [
  { nombre: "Nivel 1 · Ciudad Industrial", sub: "Fábricas, tuberías y vapor", img: "img/nivel1_industrial.webp",
    desc: "Los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, pero están custodiados por perros con mal genio. Corre entre plataformas, ductos de vapor y bodegas de harina sin detenerse.",
    amb: "Ambientada en la zona industrial de Morelia, Michoacán." },
  { nombre: "Nivel 2 · Centro de Morelia", sub: "Arcos, plaza y mercado", img: "img/nivel2_catedral.webp",
    desc: "Del mercado a los Arcos: aceras llenas de vida, puestos de pan en cada esquina y cuervos que merodean por los techos esperando el descuido perfecto para robarte un pan.",
    amb: "Ambientada en el Centro Histórico de Morelia, Michoacán." }
];

// v0.8: el Jefe Enojon ahora trae "peligro" (nivel de peligro 95/100)
const ELENCO = [
  { nombre: "Josh", rol: "El héroe panadero", img: "img/josh.png", chips: ["3 vidas", "Salto con coyote time"],
    desc: "Famoso en su cuadra por llegar tarde a todos lados y por su amor infinito al pan dulce. Una mañana la alacena amaneció vacía y no lo pensó dos veces: mochila al hombro y a llenarla de panes entre fábricas, puentes y azoteas." },
  { nombre: "Jefe Enojón", rol: "El jefe final", img: "img/jefe_perro.png", peligro: 95, chips: ["5 vidas", "Se acelera con cada golpe"],
    desc: "El perro guardián del último pan de Morelia. Cada pisotón que le das lo hace más rápido y más furioso, y su arena al final del Centro Histórico es la única puerta hacia la victoria. Nadie lo ha visto descansar: ni de noche suelta el hueso… ni el pan." },
  { nombre: "Perro del rumbo", rol: "Enemigo terrestre", img: "img/enemigo_perro.png", peligro: 60,
    desc: "Patrulla los patios industriales. En cuanto te ve cruzar su territorio, corre tras ti y no se detiene fácilmente. Si te alcanza, te quita panes y vida." },
  { nombre: "Cuervo ladrón", rol: "Enemigo aéreo", img: "img/enemigo_cuervo.png", peligro: 45,
    desc: "Vuela bajo entre los arcos del Centro y te arrebata un pan cuando menos lo esperas. Suerte esquivarlo: llega desde arriba y en silencio." }
];

const COMO_JUGAR = [
  "Muévete con A/D o las flechas y salta con espacio (también funciona con control).",
  "Recoge panes: cada uno vale 10 puntos.",
  "Tienes 3 vidas: los perros y los cuervos te quitan una al tocarte.",
  "Si caes al vacío, la partida termina de inmediato.",
  "Llega a la meta para pasar al siguiente nivel y sumar tus puntos al ranking."
];

// v0.8: preguntas reescritas, una sola idea por respuesta, sin rodeos
const PREGUNTAS = [
  { p: "¿Migajas cuesta algo?",
    r: "No. El juego y esta PWA son gratis: sin anuncios, sin compras y sin registros obligatorios." },
  { p: "¿Puedo abrir la PWA sin internet?",
    r: "Sí. La primera vez que la abres, tu navegador guarda una copia; desde ahí funciona sin conexión. Cuando vuelve internet, el ranking y tu progreso se actualizan solos." },
  { p: "¿Cómo la instalo en mi celular?",
    r: "Android (Chrome): menú de tres puntos → “Instalar aplicación”. iPhone (Safari): botón Compartir → “Agregar a pantalla de inicio”. Si tu navegador lo permite, también verás el botón “Instalar app” en el inicio." },
  { p: "¿Cómo aparecen mis puntos en el ranking?",
    r: "Cada pan vale 10 puntos. Con tu sesión iniciada, TODAS tus partidas se guardan solas: el ranking muestra tu mejor puntaje y en Tu perfil ves tus 10 mejores partidas con la fecha en que las jugaste." },
  { p: "¿Necesito una cuenta?",
    r: "Para jugar, no. La cuenta solo sirve para guardar tu puntaje, ver tu progreso aquí y aparecer en el ranking con el nombre que tú elijas." },
  { p: "¿Quién es el Jefe Enojón?",
    r: "El perro guardián del último pan de Morelia. Tiene 5 vidas y con cada pisotón se vuelve más rápido. Véncelo al final del Centro Histórico y el pan es tuyo." }
];

let fb = null;

async function conectarFirebase() {
  if (!FIREBASE_LISTO || fb) return;
  try {
    const V = "https://www.gstatic.com/firebasejs/10.14.1/";
    const [appMod, authMod, fsMod] = await Promise.all([
      import(V + "firebase-app.js"),
      import(V + "firebase-auth.js"),
      import(V + "firebase-firestore.js")
    ]);
    const app = appMod.initializeApp(FIREBASE_CONFIG);
    const auth = authMod.getAuth(app);
    // v1.0: Firestore con cache persistente: ranking, muro y perfil se siguen leyendo sin conexion.
    let db;
    try {
      db = fsMod.initializeFirestore(app, {
        localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() })
      });
    } catch (e) {
      console.warn("Cache persistente no disponible:", e.message);
      db = fsMod.getFirestore(app);
    }
    fb = { appMod, authMod, fsMod, auth, db };
    authMod.onAuthStateChanged(auth, u => {
      estado.usuario = u;
      cargarMiScore();
      adoptarPerfilTrasLogin();
      escucharPerfil();
      escucharPartidas();
      escucharCurva();
      navegar();
    });
    observarRanking();
    escucharPosts();                       // v1.0: muro en tiempo real
    await cargarPerfilLocal();
    escucharPerfilRemoto();
    subirPerfilPendiente();
  } catch (e) {
    console.warn("Firebase no disponible (¿sin conexión?):", e);
  }
}

function observarRanking() {
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "scores"),
    fsMod.orderBy("puntos", "desc"),
    fsMod.limit(20)          // se leen 20 para calcular tu puesto; la pantalla muestra el Top 10
  );
  let ultimaFirma = "";
  // includeMetadataChanges: avisa cuando pasa de "copia guardada" a "datos en vivo"
  fsMod.onSnapshot(q, { includeMetadataChanges: true }, snap => {
    const nuevo = snap.docs.map(d => {
      const v = d.data();
      return {
        uid: d.id,
        nombre: v.nombre ?? "Anónimo",
        puntos: v.puntos ?? 0,
        nivel: v.nivel ?? "",
        panes: v.panes ?? null,
        fecha: v.fecha ?? null
      };
    });
    const deCache = snap.metadata.fromCache;
    if (!deCache) estado.rankingEn = Date.now();
    const firma = JSON.stringify(nuevo.map(j => [j.uid, j.puntos, j.nombre])) + "|" + deCache;
    if (firma === ultimaFirma) { actualizarHace(); return; }   // nada cambio: no se redibuja
    ultimaFirma = firma;

    detectarCambiosRanking(estado.ranking, nuevo);
    estado.ranking = nuevo;
    estado.rankingDeCache = deCache;
    estado.fuente = "firebase";
    calcularMiPuesto();
    if (rutaActual() === "ranking") navegar();
  }, err => console.warn("Ranking:", err.message));
}

// v1.1: compara el Top 10 anterior con el nuevo para destacar quien subio, sumo puntos o es nuevo
function detectarCambiosRanking(previo, actual) {
  if (estado.fuente !== "firebase" || !previo.length) return;   // primera carga: sin destellos
  const antes = new Map(previo.slice(0, 10).map((j, i) => [j.uid, { pos: i, pts: j.puntos }]));
  const cambios = new Map();
  actual.slice(0, 10).forEach((j, i) => {
    const a = antes.get(j.uid);
    if (!a) cambios.set(j.uid, { tipo: "nuevo" });
    else if (j.puntos > a.pts) cambios.set(j.uid, { tipo: "pts", delta: j.puntos - a.pts, sube: Math.max(0, a.pos - i) });
    else if (i < a.pos) cambios.set(j.uid, { tipo: "sube", sube: a.pos - i });
  });
  if (cambios.size) { estado.cambiosRanking = cambios; estado.cambiosEn = Date.now(); }
}

// v1.1: tu puesto real. Si estas en el Top 20 sale de la lista; si no, se cuenta
// cuantos jugadores tienen mas puntos que tu (1 lectura, sin descargar documentos).
async function calcularMiPuesto() {
  const anterior = estado.miPuesto;
  if (!fb || !estado.usuario || !estado.miScore) { estado.miPuesto = null; return; }
  const pos = estado.ranking.findIndex(j => j.uid === estado.usuario.uid);
  if (pos >= 0) estado.miPuesto = pos + 1;
  else if (!(estado.miScore.puntos > 0)) estado.miPuesto = null;
  else {
    try {
      const { fsMod, db } = fb;
      const mejores = fsMod.query(fsMod.collection(db, "scores"), fsMod.where("puntos", ">", estado.miScore.puntos));
      const c = await conTimeout(fsMod.getCountFromServer(mejores), 6000);
      estado.miPuesto = c.data().count + 1;
    } catch (_) { estado.miPuesto = null; }
  }
  if (estado.miPuesto !== anterior && ["ranking", "perfil"].includes(rutaActual())) navegar();
}

function cargarMiScore() {
  if (!fb || !estado.usuario) { estado.miScore = null; return; }
  const { fsMod, db } = fb;
  const ref = fsMod.doc(db, "scores", estado.usuario.uid);
  fsMod.onSnapshot(ref, s => {
    estado.miScore = s.exists()
      ? s.data()
      : { puntos: 0, panes: 0, vidas: 0, nivel: "Aún sin jugar" };
    calcularMiPuesto();
    if (rutaActual() === "perfil") navegar();
  }, err => console.warn("Progreso:", err.message));
}

function escucharPerfil() {
  if (!fb || !estado.usuario) { estado.perfil = null; return; }
  const { fsMod, db } = fb;
  const ref = fsMod.doc(db, "jugadores", estado.usuario.uid);
  fsMod.onSnapshot(ref, s => {
    estado.perfil = s.exists() ? s.data() : null;
    if (["perfil", "ranking"].includes(rutaActual())) navegar();
  }, err => console.warn("Perfil:", err.message));
}

// v0.9: TOP 10 REAL. Unity (FirebaseGuardado) guarda TODAS las partidas en
// jugadores/{uid}/partidas; aqui se leen las 10 MEJORES de todos los tiempos
// ordenando por puntos (orden por un solo campo: no requiere indice compuesto).
function escucharPartidas() {
  if (!fb || !estado.usuario) { estado.partidas = []; return; }
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "jugadores", estado.usuario.uid, "partidas"),
    fsMod.orderBy("puntos", "desc"),
    fsMod.limit(10)
  );
  fsMod.onSnapshot(q, snap => {
    estado.partidas = snap.docs.map(d => d.data());
    contarPartidas();   // refresca el conteo total cuando entra una partida
    if (["perfil", "progreso"].includes(rutaActual())) navegar();
  }, err => console.warn("Partidas:", err.message));
}

// v0.9: la curva sigue siendo cronologica, asi que pide las ultimas 12 por
// fecha aparte (el Top 10 ordena por puntos; son dos vistas distintas).
function escucharCurva() {
  if (!fb || !estado.usuario) { estado.curva = []; return; }
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "jugadores", estado.usuario.uid, "partidas"),
    fsMod.orderBy("fecha", "desc"),
    fsMod.limit(12)
  );
  fsMod.onSnapshot(q, snap => {
    estado.curva = snap.docs.map(d => d.data());
    if (["perfil", "progreso"].includes(rutaActual())) navegar();
  }, err => console.warn("Curva:", err.message));
}

// v0.9: cuantas partidas llevas EN TOTAL (se guardan todas, no solo 10).
// getCountFromServer cuesta 1 lectura y no descarga los documentos.
async function contarPartidas() {
  if (!fb || !estado.usuario) { estado.totalPartidas = null; return; }
  try {
    const { fsMod, db } = fb;
    const col = fsMod.collection(db, "jugadores", estado.usuario.uid, "partidas");
    const cont = await fsMod.getCountFromServer(fsMod.query(col));
    estado.totalPartidas = cont.data().count;
    if (rutaActual() === "perfil") navegar();
  } catch (e) {
    // Sin conexion u otro detalle: se muestran las que ya cargaron.
    estado.totalPartidas = estado.partidas.length || null;
    console.warn("Conteo:", e.message || e);
  }
}

const ERRORES_AUTH = {
  "auth/invalid-credential": "Correo o contraseña incorrectos.",
  "auth/wrong-password": "Correo o contraseña incorrectos.",
  "auth/invalid-email": "El correo no es válido.",
  "auth/email-already-in-use": "Ese correo ya tiene cuenta.",
  "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
  "auth/user-not-found": "No existe una cuenta con ese correo.",
  "auth/too-many-requests": "Demasiados intentos. Espera un momento."
};

async function entrar(correo, clave) {
  const { authMod, auth } = fb;
  try {
    await authMod.signInWithEmailAndPassword(auth, correo, clave);
    return null;
  } catch (e) { return ERRORES_AUTH[e.code] || "No se pudo iniciar sesión: " + e.message; }
}

async function crearCuenta(correo, clave, nombre) {
  const { authMod, fsMod, auth, db } = fb;
  try {
    const nick = (nombre || "").trim();
    if (nick.length < 2) return "Escribe tu nombre de jugador (mínimo 2 letras).";
    const cred = await authMod.createUserWithEmailAndPassword(auth, correo, clave);
    try { await authMod.updateProfile(cred.user, { displayName: nick }); } catch (_) {}
    await fsMod.setDoc(fsMod.doc(db, "jugadores", cred.user.uid), {
      nombre: nick,
      correo: correo.trim(),
      creado: fsMod.serverTimestamp(),
      mejorPuntaje: 0,
      partidas: 0
    });
    return null;
  } catch (e) { return ERRORES_AUTH[e.code] || "No se pudo crear la cuenta: " + e.message; }
}

async function cambiarNombre(nuevo) {
  const nick = (nuevo || "").trim();
  if (nick.length < 2) return "El nombre necesita al menos 2 letras.";
  const { authMod, fsMod, auth, db } = fb;
  try {
    await authMod.updateProfile(auth.currentUser, { displayName: nick });
    await fsMod.setDoc(fsMod.doc(db, "jugadores", auth.currentUser.uid), { nombre: nick }, { merge: true });
    return null;
  } catch (e) { return "No se pudo guardar el nombre: " + e.message; }
}

function salir() { fb.authMod.signOut(fb.auth); }

// "olvide mi contrasena"
async function restablecer(correo) {
  const { authMod, auth } = fb;
  const c = (correo || "").trim();
  if (!c) return "Escribe tu correo arriba y luego toca aquí.";
  try {
    await authMod.sendPasswordResetEmail(auth, c);
    return null;
  } catch (e) {
    return ERRORES_AUTH[e.code] || "No se pudo enviar el correo: " + e.message;
  }
}

// texto para compartir mi puntaje
function textoCompartir() {
  const s = estado.miScore || {};
  const nombre = nombreJugadorActual() || "Un jugador";
  return nombre + " suma " + (s.puntos ?? 0) + " puntos y " + (s.panes ?? 0) +
    " panes en Migajas (Josh y los Panes), hasta " + (s.nivel ?? "el inicio") +
    ". ¿Puedes pasarme?";
}

const ICONO_LOGO = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4.5 18l4.8-4.8 3.4 3.4 3.1-3.1 3.7 3.7"/></svg>`;

// v0.8: iconos para los numeros (progreso y perfil)
const ICONO = {
  pan: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M4 11.2 C4 7.6 7.6 5.4 12 5.4 C16.4 5.4 20 7.6 20 11.2 C20 13.4 18.4 14.6 16.6 14.6 L7.4 14.6 C5.6 14.6 4 13.4 4 11.2 Z"/><path d="M8.6 8.2 V11.4 M12 7.6 V11.4 M15.4 8.2 V11.4" stroke="#FFF3E0" stroke-width="1.3" fill="none" stroke-linecap="round"/></svg>`,
  vida: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12 20.2 C5.2 14.6 3.2 10.8 3.2 8 C3.2 5.4 5.2 3.6 7.6 3.6 C9.5 3.6 11.1 4.8 12 6.5 C12.9 4.8 14.5 3.6 16.4 3.6 C18.8 3.6 20.8 5.4 20.8 8 C20.8 10.8 18.8 14.6 12 20.2 Z"/></svg>`,
  puntos: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12 2.8 L14.8 8.6 L21.2 9.5 L16.5 13.9 L17.7 20.3 L12 17.2 L6.3 20.3 L7.5 13.9 L2.8 9.5 L9.2 8.6 Z"/></svg>`,
  partida: `<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21 V3.6 M6 4.2 H17.6 L14.2 8.4 L17.6 12.6 H6"/></svg>`,
  medalla: `<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8.6" r="5.4"/><path d="M9.4 13.2 L7.6 20.6 L12 18.1 L16.4 20.6 L14.6 13.2 Z"/></svg>`
};

// cinta de papel picado para el hero
const PAPEL_PICADO = `
<svg class="papel" viewBox="0 0 280 16" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <pattern id="picado" width="40" height="16" patternUnits="userSpaceOnUse">
      <rect width="40" height="10" fill="#C0492B"/>
      <path d="M0,10 L10,16 L20,10 L30,16 L40,10 Z" fill="#C0492B"/>
      <circle cx="10" cy="5" r="2.4" fill="#FFEFDA"/>
      <circle cx="30" cy="5" r="2.4" fill="#E0A33A"/>
    </pattern>
  </defs>
  <rect width="280" height="16" fill="url(#picado)"/>
</svg>`;

// v0.8: nube y corona para la escena del inicio y el podio
const NUBE_SVG = `<svg viewBox="0 0 120 52" aria-hidden="true"><g fill="#ffffff"><ellipse cx="30" cy="36" rx="24" ry="13"/><ellipse cx="60" cy="24" rx="23" ry="16"/><ellipse cx="90" cy="34" rx="24" ry="13"/></g></svg>`;
const CORONA = `<svg class="corona" viewBox="0 0 24 17" aria-hidden="true"><path d="M2.5 15 L4.8 3.6 L9.2 9 L12 1.8 L14.8 9 L19.2 3.6 L21.5 15 Z" fill="#E0A33A" stroke="#8B5A2B" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

// v0.8: silueta de la catedral de Morelia para el fondo del inicio
const SILUETA_MORELIA = `
<svg class="silueta" viewBox="0 0 1200 240" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <g fill="currentColor">
    <rect x="238" y="88" width="84" height="152"/>
    <rect x="250" y="58" width="60" height="34"/>
    <path d="M238 90 L280 30 L322 90 Z"/>
    <rect x="878" y="88" width="84" height="152"/>
    <rect x="890" y="58" width="60" height="34"/>
    <path d="M878 90 L920 30 L962 90 Z"/>
    <rect x="322" y="150" width="556" height="90"/>
    <path d="M468 152 L600 106 L732 152 Z"/>
    <rect x="588" y="92" width="24" height="18"/>
    <rect x="0" y="234" width="1200" height="6"/>
  </g>
</svg>`;

const slot = (etiqueta, extra = "", src = "") => src
  ? `<figure class="slot con-img ${extra}">
       <img src="${src}" alt="${etiqueta}" ${extra.startsWith("xl") ? "" : 'loading="lazy"'}>
     </figure>`
  : `<figure class="slot ${extra}" role="img" aria-label="Espacio reservado para el logo: ${etiqueta}">
       ${ICONO_LOGO}<b>${etiqueta}</b><small>Logo por definir</small>
     </figure>`;

// v0.8: los numeros llevan icono
const stat = (valor, etiqueta, icono = "") => `<div class="stat">${icono ? `<span class="stat-ico">${icono}</span>` : ""}<b>${valor}</b>${etiqueta}</div>`;
const chip = t => `<span class="chip">${t}</span>`;

const COLORES_AVATAR = ["#8B5A2B", "#E0A33A", "#A37B52", "#C0492B", "#4E2F1A"];
const inicialNombre = n => ((n || "").trim().charAt(0) || "?").toUpperCase();
function colorAvatar(n) {
  let h = 0;
  for (const c of (n || "?")) h = (h * 31 + c.charCodeAt(0)) % 997;
  return COLORES_AVATAR[h % COLORES_AVATAR.length];
}
const avatar = (nombre, cls = "") => {
  const fondo = colorAvatar(nombre);
  const claro = fondo === "#E0A33A";
  return `<span class="avatar ${cls}" style="background:${fondo};color:${claro ? "var(--choco)" : "var(--masa)"}">${inicialNombre(nombre)}</span>`;
};
const nombreJugadorActual = () =>
  (estado.usuario && (estado.usuario.displayName || (estado.perfil && estado.perfil.nombre))) || "";

// v1.1: insignia de cambio reciente (sube de puesto, suma puntos, entra nuevo) durante 15 s
const marcaCambio = uid => {
  const c = estado.cambiosRanking && Date.now() - estado.cambiosEn < 15000 ? estado.cambiosRanking.get(uid) : null;
  if (!c) return { html: "", cls: "" };
  if (c.tipo === "nuevo") return { html: '<em class="delta nuevo">NUEVO</em>', cls: " destello" };
  const partes = [];
  if (c.sube > 0) partes.push("▲" + c.sube);
  if (c.delta) partes.push("+" + c.delta);
  return { html: `<em class="delta ${c.sube > 0 ? "sube" : "pts"}">${partes.join(" ")}</em>`, cls: " destello" };
};

const filaRanking = (j, i, max) => {
  const soyYo = estado.usuario && (j.uid === estado.usuario.uid || j.nombre === nombreJugadorActual());
  const fecha = j.fecha ? new Date(j.fecha).toLocaleDateString("es-MX") : "";
  const meta = [
    j.nivel && j.nivel !== "Aún sin jugar" ? j.nivel : "",
    fecha,
    (j.panes !== null && j.panes !== undefined) ? j.panes + " panes" : ""
  ].filter(Boolean).join(" · ");
  const m = marcaCambio(j.uid);
  return `<div class="row${soyYo ? " yo" : ""}${m.cls}" style="--i:${i}">
    <b class="pos">${i + 1}</b>
    ${avatar(j.nombre)}
    <span class="r-nombre">${esc(j.nombre)}${soyYo ? ' <em class="tu">tú</em>' : ""}${m.html}</span>
    <span class="r-meta">${esc(meta)}</span>
    <b class="r-pts"><span data-cuenta="${j.puntos}">${j.puntos}</span><small> pts</small></b>
    <div class="bar" style="width:${(j.puntos / max) * 100}%"></div>
  </div>`;
};

// v0.8: podio con pedestales a distinta altura y corona para el 1er lugar
const podio = (j, pos) => {
  const m = marcaCambio(j.uid);
  return `<div class="podio p${pos}${m.cls}">
     ${pos === 1 ? CORONA : ""}
     <b class="medalla">${pos}</b>
     ${avatar(j.nombre, "grande")}
     <span class="p-nombre">${esc(j.nombre)}</span>
     <b class="p-pts"><span data-cuenta="${j.puntos}">${j.puntos}</span> pts</b>${m.html}
     <div class="base"></div>
   </div>`;
};

// tarjeta de personaje; el peligro alto (jefe) se pinta en rojo ladrillo
const fichaPersona = e => `
  <article class="card ficha">
    ${slot(e.nombre, "md sprite", e.img)}
    <div class="ficha-info">
      <h4>${e.nombre}</h4>
      <p class="sub">${e.rol}</p>
      <p>${e.desc}</p>
      ${e.chips ? `<div class="chips">${e.chips.map(chip).join("")}</div>` : ""}
      ${e.peligro ? `<div class="peligro${e.peligro >= 90 ? " extremo" : ""}">
          <span>Peligro: ${e.peligro} de 100</span>
          <div class="bar-peligro" style="width:${e.peligro}%"></div>
        </div>` : ""}
    </div>
  </article>`;

const seccionFAQ = () => `
  <h3>Preguntas frecuentes</h3>
  ${PREGUNTAS.map(q => `<details class="faq"><summary>${q.p}</summary><p>${q.r}</p></details>`).join("")}`;

// v0.8: bloque de video. Si existe video/gameplay.mp4 se reproduce solo;
// mientras no, se muestra una imagen del juego (no rompe nada).
const bloqueVideo = () => `
  <h3>El juego en movimiento</h3>
  <figure class="video-caja" id="video-caja">
    <img class="video-fallback" src="img/nivel2_catedral.webp" alt="Escena del Centro de Morelia en Migajas">
    <video muted loop playsinline autoplay preload="metadata" poster="img/nivel2_catedral.webp">
      <source src="video/gameplay.mp4" type="video/mp4">
    </video>
    <figcaption>Así se ve Migajas. (Tráiler completo muy pronto.)</figcaption>
  </figure>`;

// v0.8: detecta si hay video y cambia de imagen a video sin romper nada
function montarVideo() {
  const caja = document.getElementById("video-caja");
  if (!caja || caja.dataset.listo) return;
  caja.dataset.listo = "1";
  const video = caja.querySelector("video");
  const fuente = caja.querySelector("source");
  const fallo = () => caja.classList.remove("con-video");
  if (fuente) fuente.addEventListener("error", fallo);
  video.addEventListener("error", fallo);
  video.addEventListener("canplay", () => caja.classList.add("con-video"));
  video.load();
}

// v0.7: grafica de "mi progreso". v0.9: usa estado.curva (ultimas 12 por
// fecha) porque estado.partidas ahora es el Top 10 ordenado por puntos.
function dibujarGrafica(id) {
  const cv = document.getElementById(id);
  if (!cv || !estado.curva.length) return;

  const datos = estado.curva.slice().reverse();   // orden cronologico
  const dpr = window.devicePixelRatio || 1;
  const w = cv.clientWidth || 600;
  const h = 190;
  cv.width = Math.round(w * dpr);
  cv.height = Math.round(h * dpr);
  const ctx = cv.getContext("2d");
  ctx.scale(dpr, dpr);

  const pL = 36, pR = 12, pT = 12, pB = 26;
  const areaW = w - pL - pR;
  const areaH = h - pT - pB;
  const maxP = Math.max(...datos.map(d => d.puntos ?? 0), 100);
  const pasoX = datos.length > 1 ? areaW / (datos.length - 1) : 0;
  const punto = i => ({
    x: pL + (datos.length > 1 ? i * pasoX : areaW / 2),
    y: pT + areaH - ((datos[i].puntos ?? 0) / maxP) * areaH
  });

  const Corteza = "#8B5A2B", Horneado = "#E0A33A", Choco = "#4E2F1A", Borde = "#e3cfae";

  // Rejilla y etiquetas del eje Y
  ctx.font = "11px system-ui, sans-serif";
  ctx.strokeStyle = Borde;
  ctx.fillStyle = Choco;
  for (let g = 0; g <= 2; g++) {
    const y = pT + (areaH * g) / 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(pL, y); ctx.lineTo(w - pR, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillText(String(Math.round((maxP * (2 - g)) / 2)), 6, y + 4);
  }

  // Area bajo la linea
  ctx.beginPath();
  ctx.moveTo(punto(0).x, pT + areaH);
  for (let i = 0; i < datos.length; i++) { const p = punto(i); ctx.lineTo(p.x, p.y); }
  ctx.lineTo(punto(datos.length - 1).x, pT + areaH);
  ctx.closePath();
  ctx.fillStyle = "rgba(224,163,58,.28)";
  ctx.fill();

  // Linea
  ctx.beginPath();
  for (let i = 0; i < datos.length; i++) { const p = punto(i); i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y); }
  ctx.strokeStyle = Corteza;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();

  // Puntos
  for (let i = 0; i < datos.length; i++) {
    const p = punto(i);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = Horneado;
    ctx.fill();
    ctx.strokeStyle = Choco;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Fechas de inicio y fin
  const fechaDe = d => (d && d.fecha && d.fecha.toDate) ? d.fecha.toDate() : null;
  const f0 = fechaDe(datos[0]), fN = fechaDe(datos[datos.length - 1]);
  ctx.fillStyle = Choco;
  ctx.globalAlpha = 0.75;
  if (f0) ctx.fillText(f0.toLocaleDateString("es-MX", { day: "numeric", month: "short" }), pL - 8, h - 8);
  if (fN && datos.length > 1) {
    const t = fN.toLocaleDateString("es-MX", { day: "numeric", month: "short" });
    ctx.fillText(t, w - pR - ctx.measureText(t).width, h - 8);
  }
  ctx.globalAlpha = 1;
}

const bloqueGrafica = () => {
  if (!estado.curva.length) {
    return `<p class="nota">Cuando juegues con tu sesión iniciada, aquí verás la curva de tus últimas partidas: cada punto es una partida.</p>`;
  }
  return `<canvas id="grafica-progreso" class="grafica" role="img"
    aria-label="Gráfica de puntos de tus últimas ${estado.curva.length} partidas"></canvas>
    <p class="nota">Cada punto es una partida (tus últimas ${estado.curva.length}): la línea muestra cómo va tu puntaje. ¿Va para arriba? A la panadería se le respeta.</p>`;
};

const vistas = {
  // v0.8: inicio = escena animada (nubes, sol, catedral, Josh) y solo dos botones
  inicio: () => `
    <section class="hero escena">
      <div class="cielo" aria-hidden="true">
        <div class="sol"></div>
        <div class="nube n1">${NUBE_SVG}</div>
        <div class="nube n2">${NUBE_SVG}</div>
        <div class="nube n3">${NUBE_SVG}</div>
        ${SILUETA_MORELIA}
        <img class="josh-hero" src="img/josh.png" alt="Josh, el héroe panadero">
      </div>
      ${PAPEL_PICADO}
      ${slot("Logo de Migajas", "xl", "img/logo_migajas.webp")}
      <h1>Migajas</h1>
      <p class="lema">“Un día sin pan es un día perdido.”</p>
      <p class="intro">Juego de plataformas 2D inspirado en Morelia, Michoacán. Acompaña a Josh por la Ciudad Industrial y el Centro Histórico recogiendo panes mientras esquiva perros y cuervos… y cuídate del Jefe Enojón.</p>
      <div class="acciones">
        <a class="btn grande" href="#ranking">Ver ranking</a>
        <button class="btn alt" id="instalar" hidden>Instalar app</button>
      </div>
    </section>`,

  // v0.8: datos rapidos aqui (antes en el inicio), video, sin preguntas frecuentes
  juego: () => `
    <h2>El juego</h2>
    <p class="intro">Josh es famoso en su cuadra por dos cosas: llegar tarde a todos lados y su amor infinito al pan dulce. Una mañana la alacena amaneció vacía: la panadería de la esquina cerró por remodelación y el reparto no llega hasta la tarde. Josh no lo pensó dos veces: tomó su mochila y salió a llenarla de panes.</p>
    <p class="intro">El camino pasa por la Ciudad Industrial, donde los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, custodiados por perros con mal genio. Después cruza al Centro Histórico de Morelia, donde los cuervos aprendieron a robar panes de las manos distraídas. Y en algún punto de la ciudad espera algo más grande: el jefe que guarda el último pan.</p>
    <div class="chips centro">${chip("Gratis")}${chip("Funciona sin conexión")}${chip("Hecho en Morelia")}${chip("2 mundos · 1 jefe")}</div>

    ${bloqueVideo()}

    <h3>Mundos</h3>
    ${MUNDOS.map(m => `
      <article class="card">
        ${slot(m.nombre, "md banner", m.img)}
        <h4>${m.nombre}</h4>
        <p class="sub">${m.sub}</p>
        <p>${m.desc}</p>
        <p class="amb">${m.amb}</p>
      </article>`).join("")}

    <h3>Personajes</h3>
    <p class="intro">Todos tienen su historia: el héroe con hambre, los ladrones con alas y patas… y el guardián peludo del último pan.</p>
    ${ELENCO.map(fichaPersona).join("")}

    <h3>Cómo se juega</h3>
    <ol class="pasos">${COMO_JUGAR.map(p => `<li>${p}</li>`).join("")}</ol>`,

  // v0.8: podio con pedestales + filas animadas, sin leyenda abajo
  ranking: () => {
    const lista = estado.ranking.slice(0, 10);
    const max = Math.max(...lista.map(j => j.puntos), 1);
    const entra = !estado.rkAnimado;                      // la entrada animada solo corre la primera vez
    const top = lista.slice(0, 3);
    const hayPodio = top.length === 3;
    const podios = hayPodio ? `<div class="podios">${podio(top[1], 2)}${podio(top[0], 1)}${podio(top[2], 3)}</div>` : "";
    const resto = (hayPodio ? lista.slice(3) : lista)
      .map((j, i) => filaRanking(j, i + (hayPodio ? 3 : 0), max)).join("");
    const enVivo = estado.fuente === "firebase" && !estado.rankingDeCache;
    const etiqueta = enVivo ? "En vivo" : estado.fuente === "firebase" ? "Copia guardada" : "Ejemplo";
    const sub = enVivo
      ? 'Se actualiza solo cuando alguien suma puntos · <span id="rk-hace">actualizado ahora</span>'
      : estado.fuente === "firebase"
        ? "Sin conexión: estás viendo la última copia guardada. Se pondrá en vivo al volver internet."
        : "Datos de ejemplo mientras no hay conexión con la nube.";
    return `<div class="${entra ? "entra" : ""}">
      <div class="rk-cab">
        <h2>Top 10 panaderos</h2>
        <span class="en-vivo${enVivo ? "" : " apagado"}"><i class="punto-vivo"></i>${etiqueta}</span>
      </div>
      <p class="rk-sub">${sub}</p>
      ${resumenRanking(lista)}
      ${tuPosicion(lista)}
      ${podios}${resto}
    </div>`;
  },

  perfil: () => {
    if (!fb) {
      const p = estado.progreso;
      return `<h2>Tu perfil</h2>
        <div class="stats">
          ${stat(p.panes, "panes recogidos", ICONO.pan)}${stat(p.vidas, "vidas", ICONO.vida)}${stat(p.puntos, "puntos", ICONO.puntos)}
        </div>
        <p>Nivel actual: <b>${esc(p.nivel)}</b>.</p>
        <p class="nota">Datos de ejemplo. Aquí gestionas tu cuenta de jugador: nombre, progreso y sesión. Cuando haya conexión con la nube verás tus números reales.</p>`;
    }
    if (!estado.usuario) {
      return `<h2>Tu perfil</h2>
        <p>Entra para ver tu progreso, elegir tu nombre de jugador y aparecer en el ranking global.</p>
        <form id="form-login" class="card login">
          <label for="correo">Correo</label>
          <input type="email" id="correo" required autocomplete="email">
          <label for="clave">Contraseña</label>
          <input type="password" id="clave" required minlength="6" autocomplete="current-password">
          <div id="campo-nombre" hidden>
            <label for="nombre-jugador">¿Cómo quieres que se conozca tu cuenta?</label>
            <input type="text" id="nombre-jugador" maxlength="18" placeholder="Ej. JoshDeLaCuadra" autocomplete="nickname">
            <small>Así te verán los demás en el ranking y en el juego.</small>
          </div>
          <p id="msg-login" class="error" hidden></p>
          <div class="acciones">
            <button class="btn" type="submit">Entrar</button>
            <button class="btn alt" type="button" id="modo-crear">Crear cuenta</button>
          </div>
          <button class="enlace" type="button" id="olvide">¿Olvidaste tu contraseña?</button>
        </form>`;
    }
    const u = estado.usuario;
    const nombre = u.displayName || (estado.perfil && estado.perfil.nombre) || u.email.split("@")[0];
    const creado = estado.perfil && estado.perfil.creado && estado.perfil.creado.toDate ? estado.perfil.creado.toDate() : null;
    const s = estado.miScore;
    const pos = estado.ranking.findIndex(j => j.uid === u.uid);
    const lugar = pos >= 0 ? pos + 1 : estado.miPuesto;     // v1.1: puesto real aunque no estes en el Top 20
    const puesto = lugar
      ? `Vas en el <b>puesto ${lugar}</b> del ranking global.`
      : "Aún no apareces en el ranking: termina un nivel en el juego para sumar puntos.";
    // v0.9: conteo real de partidas guardadas (respaldo: las ya cargadas).
    const partidasJugadas = estado.totalPartidas ?? estado.partidas.length;
    const numeros = s
      ? `<div class="stats">
           ${stat(s.puntos ?? 0, "mejor puntaje", ICONO.puntos)}${stat(s.panes ?? 0, "panes recogidos", ICONO.pan)}${stat(partidasJugadas, "partidas registradas", ICONO.partida)}${stat(lugar ? "#" + lugar : "—", "puesto en el ranking", ICONO.medalla)}
         </div>
         <h3>Tu curva de partidas</h3>
         ${bloqueGrafica()}
         <p>Tu mejor partida suma <b>${s.puntos ?? 0} puntos</b>, con <b>${s.panes ?? 0} panes</b> recogidos, y llegaste hasta <b>${esc(s.nivel ?? "el inicio")}</b>. Vidas actuales: <b>${s.vidas ?? 0}</b>.</p>`
      : `<p>Cargando tus números...</p>`;
    // v0.9: Top 10 con fecha, medallas para los tres primeros y conteo total.
    const demas = estado.totalPartidas && estado.totalPartidas > estado.partidas.length
      ? ` Las demás ${estado.totalPartidas - estado.partidas.length} también quedan guardadas.`
      : "";
    const lista = estado.partidas.length
      ? `<div class="lista-partidas">
           ${estado.partidas.map((p, i) => {
             const f = p.fecha && p.fecha.toDate ? p.fecha.toDate() : null;
             const cuando = f ? f.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" }) : "";
             const medalla = i === 0 ? " p1" : i === 1 ? " p2" : i === 2 ? " p3" : "";
             return `<div class="partida${medalla}">
               <span class="pos" aria-hidden="true">${i + 1}</span>
               <span class="ptos"><b>${p.puntos ?? 0}</b> pts</span>
               <span class="panes">${p.panes ?? 0} panes</span>
               <span class="niv">${p.nivel ?? ""}</span>
               <span class="fec">${cuando}</span>
             </div>`;
           }).join("")}
         </div>
         <p class="nota">Estas son tus <b>10 mejores partidas</b> de todos los tiempos, con la fecha en que las jugaste.${demas} Cada partida (ganada o perdida) se registra sola.</p>`
      : `<p class="nota">Aún no hay partidas registradas. Juega en Unity con tu sesión iniciada: al ganar, perder o pasar de nivel, la partida queda guardada aquí.</p>`;
    return `<h2>Tu perfil</h2>
      <p class="nota">Aquí está todo junto: tu cuenta, tu progreso y tus mejores partidas.</p>
      <div class="card perfil-cab">
        ${avatar(nombre, "xl")}
        <div>
          <h4>${nombre}</h4>
          <p class="sub">${u.email}</p>
          <p class="amb">${creado ? "Jugador desde " + creado.toLocaleDateString("es-MX") + ". " : ""}${puesto}</p>
        </div>
      </div>
      <form id="form-nombre" class="card login">
        <label for="nuevo-nombre">Cambiar nombre de jugador</label>
        <input type="text" id="nuevo-nombre" maxlength="18" value="${nombre}">
        <p id="msg-nombre" class="error" hidden></p>
        <button class="btn alt" type="submit">Guardar nombre</button>
      </form>
      <h3>Tus números</h3>
      ${numeros}
      <h3>Tus mejores partidas${estado.totalPartidas ? ` <span class="chip-count">${estado.totalPartidas} jugadas</span>` : ""}</h3>
      ${lista}
      <div class="acciones">
        <button class="btn alt" id="compartir">Compartir mi puntaje</button>
        <button class="btn alt" id="cerrar-sesion">Cerrar sesión</button>
      </div>`;
  },

  muro: () => `
    <h2>Muro de la comunidad</h2>
    <p>Novedades, trucos y gritos de guerra de los panaderos de Morelia. Puedes publicar aunque no tengas internet: tu mensaje queda guardado en el dispositivo y se envía solo cuando regresa la red.</p>
    <div class="muro-barra">
      <button class="btn alt" id="btn-buscar" type="button" aria-expanded="false" aria-controls="barra-busqueda">${ICONO_LUPA} Buscar</button>
      <button class="btn" id="btn-perfil-modal" type="button">${ICONO_USUARIO} Perfil del muro</button>
      <span id="estado-red" class="chip-red" role="status"></span>
    </div>
    <div id="barra-busqueda" class="busqueda" hidden>
      <input type="search" id="input-busqueda" placeholder="Buscar por autor o mensaje…" autocomplete="off" aria-label="Buscar en el muro">
      <button type="button" id="btn-limpiar-busqueda" aria-label="Limpiar búsqueda" hidden>&times;</button>
    </div>
    <p id="resultados" class="resultados" aria-live="polite"></p>
    <div id="feed" class="feed"></div>`,

  acerca: () => `
    <h2>Acerca del juego</h2>
    <p>Josh y los Panes es un juego de plataformas 2D desarrollado en Unity, con niveles inspirados en lugares reales de Morelia, Michoacán: la Ciudad Industrial y el Centro Histórico.</p>
    <p>Esta página es la <b>PWA compañera</b> del juego: aquí consultas el ranking global, tu progreso y las novedades, incluso sin conexión. La misma información vive en la app de Android y en el juego, conectados por un login compartido en Firebase.</p>
    <h3>Tecnología</h3>
    <div class="chips">${chip("Unity 2D")}${chip("PWA sin conexión")}${chip("Background Sync + IndexedDB")}${chip("App Android · Kotlin + Compose")}${chip("Firebase Auth y Firestore")}</div>
    <h3>Identidad</h3>
    <div class="duo">
      ${slot("Kamalon Games", "md banner", "img/logo_kamalon.webp")}
      ${slot("Ícono de la app", "md sprite", "img/icono_concha.png")}
    </div>
    ${seccionFAQ()}
    <p class="version">Versión 1.0 · Hecho con cariño en Morelia, Michoacán</p>`
};

// ============================================================================
//  v1.0 · MURO DE LA COMUNIDAD
//  Semana 9  -> Background Sync + IndexedDB (cola "sync-posts")
//  Semana 10 -> feed desde IndexedDB + Cloud Firestore en tiempo real (onSnapshot)
//  Semana 11 -> publicaciones sin conexion con la insignia "Pendiente de red"
//  App Shell -> boton de recarga, buscador reactivo y modal de perfil
// ============================================================================
const byId = id => document.getElementById(id);

const ICONO_LUPA = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>`;
const ICONO_USUARIO = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" style="vertical-align:-3px"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c.8-4 4-5.5 7.5-5.5s6.7 1.5 7.5 5.5"/></svg>`;
const ICONO_RELOJ = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`;

// Evita que el texto de otras personas se interprete como HTML
function esc(t) {
  return String(t ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
// Para buscar sin importar mayusculas ni acentos ("panaderia" encuentra "Panadería")
const norm = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const nuevoId = () => "p-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);

function conTimeout(promesa, ms = 8000) {
  return Promise.race([promesa, new Promise((_, rechazar) => setTimeout(() => rechazar(new Error("tiempo agotado")), ms))]);
}

let temporizadorToast = null;
function toast(mensaje) {
  const t = byId("toast");
  if (!t) return;
  t.textContent = mensaje;
  t.hidden = false;
  clearTimeout(temporizadorToast);
  temporizadorToast = setTimeout(() => { t.hidden = true; }, 3800);
}

function textoFecha(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const hora = d.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", hour12: false });
  if (d.toDateString() === new Date().toDateString()) return hora;
  return d.toLocaleDateString("es-MX", { day: "numeric", month: "short" }) + ", " + hora;
}

// ---------------------------------------------------------------- feed (IndexedDB -> pantalla)
async function cargarPostsLocales() {
  try {
    const lista = await obtenerPosts();
    lista.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
    estado.posts = lista;
  } catch (e) {
    console.warn("IndexedDB no disponible:", e);
    estado.posts = [];
  }
}

function tarjetaPost(p) {
  const pendiente = p.pendiente
    ? `<span class="badge-pend" title="Se enviará cuando regrese internet">${ICONO_RELOJ}Pendiente de red</span>`
    : "";
  return `<article class="card post${p.recien ? " nuevo" : ""}" data-id="${esc(p.id)}">
    ${avatar(p.autor, "grande")}
    <div class="post-cuerpo">
      <div class="post-cab">
        <b class="post-autor">${esc(p.autor)}</b>
        <time class="post-hora" datetime="${esc(p.fecha)}">${esc(textoFecha(p.fecha))}</time>
        ${pendiente}
      </div>
      <p class="post-texto">${esc(p.contenido)}</p>
    </div>
  </article>`;
}

// Dibuja (o filtra) el feed. Se llama al teclear en el buscador: no recarga la pantalla completa.
function pintarFeed() {
  const cont = byId("feed");
  if (!cont) return;
  const consulta = norm(estado.busqueda.trim());
  const lista = consulta
    ? estado.posts.filter(p => norm(p.autor + " " + p.contenido).includes(consulta))
    : estado.posts;

  const res = byId("resultados");
  if (res) {
    res.textContent = consulta
      ? (lista.length === 1 ? "1 resultado" : lista.length + " resultados") + " para “" + estado.busqueda.trim() + "”"
      : "";
  }

  if (!estado.posts.length) {
    cont.innerHTML = `<p class="nota feed-vacio">Aún no hay publicaciones. Toca el botón dorado y sé el primero en escribir en el muro.</p>`;
  } else if (!lista.length) {
    cont.innerHTML = `<p class="nota feed-vacio">Nada coincide con tu búsqueda. Prueba con otro nombre o palabra.</p>`;
  } else {
    cont.innerHTML = lista.map(tarjetaPost).join("");
  }
  estado.posts.forEach(p => { delete p.recien; });
  actualizarChipRed();
}

async function actualizarChipRed() {
  const chip = byId("estado-red");
  if (!chip) return;
  let n = 0;
  try { n = await contarColaSync(); } catch (_) { /* sin IndexedDB */ }
  const enLinea = navigator.onLine;
  chip.classList.toggle("sin-red", !enLinea);
  chip.textContent = (enLinea ? "En línea" : "Sin conexión") + (n ? " · " + n + (n === 1 ? " pendiente" : " pendientes") : "");
}

// ---------------------------------------------------------------- Firestore -> IndexedDB (onSnapshot)
async function aplicarPostsDeFirestore(docs) {
  const cambios = [];
  for (const d of docs) {
    // Nuestras propias escrituras aun sin confirmar las maneja publicarPost()
    if (d.metadata && d.metadata.hasPendingWrites) continue;
    const v = d.data();
    const f = v.fecha && v.fecha.toDate ? v.fecha.toDate() : new Date();
    cambios.push({ id: d.id, autor: v.autor ?? "Anónimo", contenido: v.contenido ?? "", fecha: f.toISOString(), pendiente: false });
    await quitarDeColaSync(d.id);   // si estaba en la cola offline, ya llego a la nube
  }
  if (cambios.length) await guardarPosts(cambios);
  await cargarPostsLocales();
  if (rutaActual() === "muro") pintarFeed();
}

function consultaPosts() {
  const { fsMod, db } = fb;
  return fsMod.query(fsMod.collection(db, "posts"), fsMod.orderBy("fecha", "desc"), fsMod.limit(50));
}

let desuscribirPosts = null;
function escucharPosts() {
  if (!fb || desuscribirPosts) return;
  desuscribirPosts = fb.fsMod.onSnapshot(consultaPosts(), async snap => {
    try {
      const vigentes = [];
      for (const cambio of snap.docChanges()) {
        if (cambio.type === "removed") {
          await eliminarPost(cambio.doc.id);
          await quitarDeColaSync(cambio.doc.id);
        } else {
          vigentes.push(cambio.doc);
        }
      }
      await aplicarPostsDeFirestore(vigentes);
    } catch (e) { console.warn("Posts:", e); }
  }, err => console.warn("Posts:", err.message));
}

async function traerPostsDelServidor() {
  const snap = await conTimeout(fb.fsMod.getDocsFromServer(consultaPosts()), 8000);
  await aplicarPostsDeFirestore(snap.docs);
}

// ---------------------------------------------------------------- publicar (con o sin red)
async function publicarPost(autor, contenido) {
  const post = {
    id: nuevoId(),
    autor: autor.trim().slice(0, 18),
    contenido: contenido.trim().slice(0, 280),
    fecha: new Date().toISOString(),
    pendiente: true
  };

  // 1) SIEMPRE se guarda primero en IndexedDB: 'posts' (feed) y 'sync-posts' (cola)
  await guardarPost(post);
  await guardarEnColaSync(post);
  await cargarPostsLocales();
  const visible = estado.posts.find(p => p.id === post.id);
  if (visible) visible.recien = true;
  if (rutaActual() === "muro") pintarFeed();

  // 2) Con red, intenta publicarla directo en Firestore
  if (navigator.onLine && fb) {
    try {
      const { fsMod, db } = fb;
      await conTimeout(fsMod.setDoc(fsMod.doc(db, "posts", post.id), {
        autor: post.autor,
        contenido: post.contenido,
        fecha: fsMod.Timestamp.fromDate(new Date(post.fecha))
      }), 8000);
      await quitarDeColaSync(post.id);
      await guardarPost({ ...post, pendiente: false });
      await cargarPostsLocales();
      if (rutaActual() === "muro") pintarFeed();
      toast("Publicado en el muro ✓");
      return "enviado";
    } catch (e) {
      console.warn("[App] No se pudo publicar ahora; queda en la cola sync-posts:", e.message);
    }
  }

  // 3) Sin red: queda en 'sync-posts' y se registra la tarea de Background Sync
  await pedirSync();
  toast("Sin conexión: tu publicación quedó en la cola y se enviará sola.");
  return "en-cola";
}

// Registra la tarea de Background Sync (o, si el navegador no la tiene, le pide al SW vaciar la cola)
async function pedirSync() {
  if (!("serviceWorker" in navigator)) return false;
  try {
    const registro = await navigator.serviceWorker.ready;
    if ("SyncManager" in window) {
      await registro.sync.register("sync-firebase-posts");
      console.log("[App] Background Sync registrado: sync-firebase-posts");
      return true;
    }
    // Safari / Firefox: no existe SyncManager; el SW vacia la cola cuando se lo pedimos
    if (registro.active) registro.active.postMessage({ tipo: "vaciar-cola" });
  } catch (e) {
    console.warn("[App] No se pudo registrar la sincronización:", e.message);
  }
  return false;
}

// ---------------------------------------------------------------- boton de recarga del encabezado
async function recargarTodo() {
  const btn = byId("btn-recargar");
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.classList.add("girando");
  btn.setAttribute("aria-busy", "true");
  const inicio = Date.now();
  let mensaje = "Contenido actualizado ✓";

  try {
    await cargarPostsLocales();
    if (navigator.onLine) {
      await pedirSync();                          // vacia la cola de publicaciones pendientes
      if (fb) await traerPostsDelServidor();      // trae lo ultimo de Firestore
    } else {
      mensaje = "Sin conexión: mostrando la copia guardada.";
    }
  } catch (e) {
    console.warn("Recarga:", e.message || e);
    mensaje = "No se pudo actualizar todo. Intenta de nuevo.";
  }

  // la animacion dura al menos un instante para que se note
  await new Promise(r => setTimeout(r, Math.max(0, 800 - (Date.now() - inicio))));
  if (rutaActual() === "muro") pintarFeed(); else navegar();
  btn.classList.remove("girando");
  btn.removeAttribute("aria-busy");
  btn.disabled = false;
  toast(mensaje);
}

// ---------------------------------------------------------------- perfil (IndexedDB "perfil" + Firestore "perfiles")
async function cargarPerfilLocal() {
  try { estado.perfilLocal = (await obtenerPerfil()) || null; } catch (_) { estado.perfilLocal = null; }
}

async function guardarPerfilLocal(datos) {
  const previo = estado.perfilLocal || (await obtenerPerfil()) || {};
  const docId = estado.usuario
    ? estado.usuario.uid
    : (previo.docId && previo.docId.startsWith("anon-") ? previo.docId : "anon-" + Math.random().toString(36).slice(2, 12));
  const registro = { id: "usuario_activo", docId, ...datos, actualizado: new Date().toISOString(), sincronizado: false };
  await guardarPerfil(registro);
  estado.perfilLocal = registro;
  return registro;
}

// Sube el perfil a Firestore. Sin red, la promesa queda esperando y se completa al volver internet.
async function subirPerfil(registro) {
  if (!fb) return false;     // se reintenta cuando Firebase conecta
  const { fsMod, db } = fb;
  await fsMod.setDoc(fsMod.doc(db, "perfiles", registro.docId), {
    nombre: registro.nombre,
    panFavorito: registro.panFavorito || "",
    bio: registro.bio || "",
    actualizado: fsMod.serverTimestamp()
  }, { merge: true });
  const actual = await obtenerPerfil();
  if (actual && actual.actualizado === registro.actualizado) {
    actual.sincronizado = true;
    await guardarPerfil(actual);
    estado.perfilLocal = actual;
  }
  return true;
}

async function subirPerfilPendiente() {
  const p = await obtenerPerfil();
  if (p && !p.sincronizado) {
    estado.perfilLocal = p;
    subirPerfil(p).catch(e => console.warn("Perfil:", e.message));
  }
}

// Si alguien con perfil de invitado inicia sesion, su perfil pasa a llamarse con su uid
async function adoptarPerfilTrasLogin() {
  if (!estado.usuario) return;
  await cargarPerfilLocal();
  const p = estado.perfilLocal;
  if (p && p.docId !== estado.usuario.uid) {
    const movido = { ...p, docId: estado.usuario.uid, sincronizado: false };
    await guardarPerfil(movido);
    estado.perfilLocal = movido;
    subirPerfil(movido).catch(e => console.warn("Perfil:", e.message));
  }
  escucharPerfilRemoto();
}

let desuscribirPerfil = null, perfilRemotoId = null;
function escucharPerfilRemoto() {
  if (!fb) return;
  const id = estado.usuario ? estado.usuario.uid : (estado.perfilLocal && estado.perfilLocal.docId);
  if (!id || id === perfilRemotoId) return;
  if (desuscribirPerfil) desuscribirPerfil();
  perfilRemotoId = id;
  const { fsMod, db } = fb;
  desuscribirPerfil = fsMod.onSnapshot(fsMod.doc(db, "perfiles", id), async s => {
    if (!s.exists() || s.metadata.hasPendingWrites) return;
    const local = await obtenerPerfil();
    if (local && !local.sincronizado) return;      // lo local que aun no sube tiene prioridad
    const d = s.data();
    const registro = {
      id: "usuario_activo", docId: id,
      nombre: d.nombre ?? "", panFavorito: d.panFavorito ?? "", bio: d.bio ?? "",
      actualizado: d.actualizado && d.actualizado.toDate ? d.actualizado.toDate().toISOString() : new Date().toISOString(),
      sincronizado: true
    };
    await guardarPerfil(registro);
    estado.perfilLocal = registro;
  }, err => console.warn("Perfiles:", err.message));
}

function refrescarEstadoPerfil() {
  const el = byId("perfil-estado");
  if (!el) return;
  const p = estado.perfilLocal;
  el.classList.toggle("ok", !!(p && p.sincronizado));
  el.textContent = !p ? "" : p.sincronizado
    ? "✓ Sincronizado con la nube"
    : "Guardado en este dispositivo · pendiente de subir a la nube";
}

const nombrePredeterminado = () =>
  (estado.perfilLocal && estado.perfilLocal.nombre) || nombreJugadorActual() || "";

function abrirModalPost() {
  const campo = byId("input-autor");
  if (!campo.value) campo.value = nombrePredeterminado();
  const dlg = byId("modal-post");
  if (!dlg.open) dlg.showModal();
  (campo.value ? byId("input-mensaje") : campo).focus();
}

async function abrirModalPerfil() {
  await cargarPerfilLocal();
  const p = estado.perfilLocal || {};
  byId("perfil-nombre").value = p.nombre || nombreJugadorActual() || "";
  byId("perfil-pan").value = p.panFavorito || "";
  byId("perfil-bio").value = p.bio || "";
  refrescarEstadoPerfil();
  const dlg = byId("modal-perfil");
  if (!dlg.open) dlg.showModal();
}

// ---------------------------------------------------------------- eventos de la vista #muro
function conectarMuro() {
  const barra = byId("barra-busqueda"), entrada = byId("input-busqueda");
  const btnBuscar = byId("btn-buscar"), limpiar = byId("btn-limpiar-busqueda");

  if (estado.busqueda) { barra.hidden = false; entrada.value = estado.busqueda; btnBuscar.setAttribute("aria-expanded", "true"); }
  limpiar.hidden = !estado.busqueda;

  btnBuscar.onclick = () => {
    const abrir = barra.hidden;
    barra.hidden = !abrir;
    btnBuscar.setAttribute("aria-expanded", String(abrir));
    if (abrir) entrada.focus();
    else { entrada.value = ""; estado.busqueda = ""; limpiar.hidden = true; pintarFeed(); }
  };
  // filtrado reactivo: en cada tecla
  entrada.oninput = () => { estado.busqueda = entrada.value; limpiar.hidden = !entrada.value; pintarFeed(); };
  limpiar.onclick = () => { entrada.value = ""; estado.busqueda = ""; limpiar.hidden = true; pintarFeed(); entrada.focus(); };
  byId("btn-perfil-modal").onclick = abrirModalPerfil;

  pintarFeed();                                   // lo que ya hay en memoria, al instante
  cargarPostsLocales().then(() => { if (rutaActual() === "muro") pintarFeed(); });   // y lo de IndexedDB
}

// Cosas fijas del App Shell (boton flotante, modales, recarga, mensajes del Service Worker)
function actualizarShell(ruta) {
  const fab = byId("btn-nuevo-post");
  if (fab) fab.hidden = ruta !== "muro";
}

function iniciarShell() {
  byId("btn-recargar").onclick = recargarTodo;
  byId("btn-nuevo-post").onclick = abrirModalPost;

  document.querySelectorAll("dialog.modal [data-cerrar]").forEach(b => { b.onclick = () => b.closest("dialog").close(); });
  document.querySelectorAll("dialog.modal").forEach(d => d.addEventListener("click", ev => { if (ev.target === d) d.close(); }));

  // publicar
  const mensaje = byId("input-mensaje"), contador = byId("contador-mensaje");
  mensaje.addEventListener("input", () => { contador.textContent = mensaje.value.length + " / 280"; });
  byId("form-post").addEventListener("submit", async ev => {
    ev.preventDefault();
    const autor = byId("input-autor").value, texto = mensaje.value;
    if (!autor.trim() || !texto.trim()) return;
    const btn = byId("btn-publicar");
    btn.disabled = true;
    try {
      byId("modal-post").close();
      mensaje.value = ""; contador.textContent = "0 / 280";
      await publicarPost(autor, texto);
    } catch (e) {
      console.error("Publicar:", e);
      toast("No se pudo guardar la publicación en este dispositivo.");
    } finally { btn.disabled = false; }
  });

  // guardar perfil
  byId("form-perfil").addEventListener("submit", async ev => {
    ev.preventDefault();
    const nombre = byId("perfil-nombre").value.trim();
    if (!nombre) return;
    const registro = await guardarPerfilLocal({
      nombre, panFavorito: byId("perfil-pan").value, bio: byId("perfil-bio").value.trim()
    });
    refrescarEstadoPerfil();
    byId("modal-perfil").close();
    toast(navigator.onLine ? "Perfil guardado ✓" : "Perfil guardado en tu dispositivo; se subirá al volver la red.");
    escucharPerfilRemoto();
    subirPerfil(registro).then(refrescarEstadoPerfil).catch(e => console.warn("Perfil:", e.message));
  });

  // el Service Worker avisa cuando termina de vaciar la cola
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", async ev => {
      if (ev.data && ev.data.tipo === "sync-completo") {
        await cargarPostsLocales();
        if (rutaActual() === "muro") pintarFeed();
        toast(ev.data.enviados === 1 ? "Se envió 1 publicación pendiente ✓" : "Se enviaron " + ev.data.enviados + " publicaciones pendientes ✓");
      }
    });
  }

  window.addEventListener("online", () => { actualizarChipRed(); pedirSync(); });
  window.addEventListener("offline", () => { actualizarChipRed(); });

  // datos locales al arrancar (el feed se ve aunque no haya internet)
  cargarPostsLocales().then(() => { if (rutaActual() === "muro") pintarFeed(); });
  cargarPerfilLocal();
  // si quedo algo en la cola de una sesion anterior y ya hay red, se vacia
  contarColaSync().then(n => { if (n && navigator.onLine) pedirSync(); }).catch(() => {});
}


// ---------------------------------------------------------------- v1.1 · Top 10 "vivo"
function resumenRanking(lista) {
  if (!lista.length) return "";
  const lider = lista[0];
  const panes = lista.reduce((t, j) => t + (j.panes || 0), 0);
  const entrada = lista.length >= 10 ? lista[9].puntos + 1 : 1;
  return `<div class="rk-resumen">
    <div class="rk-dato"><small>Líder</small><b>${esc(lider.nombre)}</b><span>${lider.puntos} pts</span></div>
    <div class="rk-dato"><small>Panes del Top 10</small><b><span data-cuenta="${panes}">${panes}</span></b><span>recogidos entre todos</span></div>
    <div class="rk-dato"><small>Para entrar al Top 10</small><b><span data-cuenta="${entrada}">${entrada}</span> pts</b><span>${lista.length >= 10 ? "supera al puesto 10" : "¡aún hay lugares libres!"}</span></div>
  </div>`;
}

function tuPosicion(lista) {
  if (!fb) return "";
  if (!estado.usuario) {
    return `<div class="card tu-pos"><b>¿Y tú, panadero?</b>
      <p>Entra a tu perfil para ver en qué puesto vas y cuántos puntos te faltan.</p>
      <a class="btn alt" href="#perfil">Entrar</a></div>`;
  }
  const s = estado.miScore;
  if (!s || !(s.puntos > 0)) {
    return `<div class="card tu-pos"><b>Aún no apareces en el ranking</b>
      <p>Termina un nivel en el juego para sumar puntos y entrar a la competencia.</p></div>`;
  }
  const pos = lista.findIndex(j => j.uid === estado.usuario.uid);
  if (pos === 0) {
    return `<div class="card tu-pos"><b>¡Vas en primer lugar! 👑</b><p>Tienes <b>${s.puntos} pts</b>. Defiende tu corona.</p></div>`;
  }
  if (pos > 0) {
    const falta = lista[pos - 1].puntos - s.puntos + 1;
    return `<div class="card tu-pos"><b>¡Estás en el Top 10! Puesto #${pos + 1}</b>
      <p>Tienes <b>${s.puntos} pts</b>. Te faltan <b>${falta} pts</b> para superar a ${esc(lista[pos - 1].nombre)}.</p></div>`;
  }
  const lugar = estado.miPuesto ? `Vas en el puesto <b>#${estado.miPuesto}</b> con <b>${s.puntos} pts</b>.` : `Tienes <b>${s.puntos} pts</b>.`;
  const falta = lista.length >= 10 ? ` Te faltan <b>${lista[9].puntos - s.puntos + 1} pts</b> para entrar al Top 10.` : "";
  return `<div class="card tu-pos"><b>Sigues en la carrera</b><p>${lugar}${falta}</p></div>`;
}

// "actualizado hace X s" se refresca solo, sin redibujar la pantalla
function actualizarHace() {
  const el = document.getElementById("rk-hace");
  if (!el || !estado.rankingEn) return;
  const seg = Math.max(0, Math.round((Date.now() - estado.rankingEn) / 1000));
  el.textContent = seg < 5 ? "actualizado ahora" : seg < 60 ? "actualizado hace " + seg + " s" : "actualizado hace " + Math.floor(seg / 60) + " min";
}

// Los numeros del ranking "cuentan" desde 0 la primera vez que entras (respeta reduce-motion)
function animarContadores(raiz) {
  if (!raiz || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
  raiz.querySelectorAll("[data-cuenta]").forEach(el => {
    const meta = Number(el.dataset.cuenta);
    if (!Number.isFinite(meta) || meta <= 0) return;
    const t0 = performance.now(), dur = 800;
    el.textContent = "0";
    const paso = ahora => {
      const k = Math.min(1, (ahora - t0) / dur);
      el.textContent = Math.round(meta * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(paso); else el.textContent = String(meta);
    };
    requestAnimationFrame(paso);
  });
}

const TITULOS = { inicio: "Inicio", juego: "El juego", ranking: "Ranking", muro: "Muro", perfil: "Tu perfil", acerca: "Acerca" };
// v1.1: "Mi progreso" y "Perfil" son una sola pantalla; los enlaces viejos a #progreso siguen funcionando
const rutaActual = () => {
  let h = location.hash.slice(1);
  if (h === "progreso") h = "perfil";
  return h in vistas ? h : "inicio";
};

let temporizadorRanking = null;
function navegar() {
  const ruta = rutaActual();
  clearInterval(temporizadorRanking);
  if (ruta !== "ranking") estado.rkAnimado = false;      // la proxima visita vuelve a animarse
  const view = document.getElementById("view");
  view.innerHTML = vistas[ruta]();
  window.scrollTo(0, 0);
  document.querySelectorAll("#nav a").forEach(a => {
    const activa = a.getAttribute("href") === "#" + ruta;
    a.classList.toggle("activo", activa);
    if (activa) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.title = "Migajas · " + TITULOS[ruta];
  conectarEventos(ruta);
  conectarInstalar();
  actualizarShell(ruta);
  if (ruta === "juego") montarVideo();
  // pintar la grafica de progreso si esta pantalla la trae
  if (["perfil", "progreso"].includes(ruta)) dibujarGrafica("grafica-progreso");
}

function conectarEventos(ruta) {
  if (ruta === "muro") conectarMuro();
  if (ruta === "ranking") {
    // la entrada animada se reserva para cuando ya hay datos reales (no se gasta con los de ejemplo)
    if (!estado.rkAnimado && (estado.fuente === "firebase" || !FIREBASE_LISTO)) {
      animarContadores(document.getElementById("view"));
      estado.rkAnimado = true;
    }
    actualizarHace();
    temporizadorRanking = setInterval(actualizarHace, 5000);
  }
  if (ruta === "perfil") {
    const form = document.getElementById("form-login");
    if (form) {
      const msg = document.getElementById("msg-login");
      const campoNombre = document.getElementById("campo-nombre");
      const btnEnviar = form.querySelector('button[type="submit"]');
      const btnModo = document.getElementById("modo-crear");
      let modo = "entrar";
      const mostrar = e => { if (e) { msg.textContent = e; msg.hidden = false; } };
      btnModo.onclick = () => {
        modo = modo === "entrar" ? "crear" : "entrar";
        campoNombre.hidden = modo !== "crear";
        btnEnviar.textContent = modo === "crear" ? "Crear cuenta" : "Entrar";
        btnModo.textContent = modo === "crear" ? "Ya tengo cuenta" : "Crear cuenta";
        msg.hidden = true;
      };
      form.addEventListener("submit", async ev => {
        ev.preventDefault();
        const correo = document.getElementById("correo").value.trim();
        const clave = document.getElementById("clave").value;
        if (modo === "crear") {
          mostrar(await crearCuenta(correo, clave, document.getElementById("nombre-jugador").value));
        } else {
          mostrar(await entrar(correo, clave));
        }
      });

      // olvide mi contrasena
      const btnOlvide = document.getElementById("olvide");
      if (btnOlvide) btnOlvide.onclick = async () => {
        const correo = document.getElementById("correo").value.trim();
        const e = await restablecer(correo);
        msg.textContent = e || "Te enviamos un correo para crear una contraseña nueva. Revisa tu bandeja (y la carpeta de spam).";
        msg.hidden = false;
        msg.classList.toggle("ok", !e);
      };
    }
    const formNombre = document.getElementById("form-nombre");
    if (formNombre) {
      formNombre.addEventListener("submit", async ev => {
        ev.preventDefault();
        const msg = document.getElementById("msg-nombre");
        const e = await cambiarNombre(document.getElementById("nuevo-nombre").value);
        if (e) { msg.textContent = e; msg.hidden = false; } else navegar();
      });
    }
    const salirBtn = document.getElementById("cerrar-sesion");
    if (salirBtn) salirBtn.onclick = salir;

    // compartir mi puntaje (WhatsApp, correo, mensaje, etc.)
    const btnCompartir = document.getElementById("compartir");
    if (btnCompartir) btnCompartir.onclick = async () => {
      const texto = textoCompartir();
      try {
        if (navigator.share) {
          await navigator.share({ title: "Migajas", text: texto, url: location.origin + location.pathname });
        } else {
          await navigator.clipboard.writeText(texto + " " + location.origin + location.pathname);
          const original = btnCompartir.textContent;
          btnCompartir.textContent = "¡Copiado!";
          setTimeout(() => { btnCompartir.textContent = original; }, 2000);
        }
      } catch (_) { /* el usuario canceló la ventana de compartir */ }
    };
  }
}
window.addEventListener("hashchange", navegar);

// redibujar la grafica si la ventana cambia de tamano
let retrasoGrafica = null;
window.addEventListener("resize", () => {
  if (!["perfil", "progreso"].includes(rutaActual())) return;
  clearTimeout(retrasoGrafica);
  retrasoGrafica = setTimeout(() => dibujarGrafica("grafica-progreso"), 150);
});

let promptInstalar = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalar = e; conectarInstalar(); });
function conectarInstalar() {
  const b = document.getElementById("instalar");
  if (!b || !promptInstalar) return;
  b.hidden = false;
  b.onclick = async () => { promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; b.hidden = true; };
}

const aviso = () => (document.getElementById("net").hidden = navigator.onLine);
window.addEventListener("online", aviso); window.addEventListener("offline", aviso);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js");
iniciarShell(); aviso(); navegar(); conectarFirebase();
