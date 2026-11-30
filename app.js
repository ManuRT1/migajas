// ============================================================
// 1) CONFIGURACIÓN DE FIREBASE
// Consola de Firebase → Configuración del proyecto → Tus apps → Web.
// Mientras haya "PEGA_", la app muestra datos de ejemplo y no toca Firebase.
// ============================================================
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCj9EFD35QoowMRU4qd9MPNnaew9LXS6Xw",
  authDomain: "migajas-99d8b.firebaseapp.com",
  projectId: "migajas-99d8b",
  storageBucket: "migajas-99d8b.firebasestorage.app",
  messagingSenderId: "625665267622",
  appId: "1:625665267622:web:7bc11c4f4c2cdde8fbe167"
};
const FIREBASE_LISTO = !FIREBASE_CONFIG.apiKey.startsWith("PEGA_");

// ============================================================
// 2) ESTADO DE LA APP
// ============================================================
const estado = {
  ranking: [
    { nombre: "Josh", puntos: 480 }, { nombre: "Marco", puntos: 410 },
    { nombre: "Kevin", puntos: 350 }, { nombre: "Ana", puntos: 220 }
  ],
  progreso: { nivel: "Centro de Morelia", panes: 48, vidas: 2, puntos: 480 },
  fuente: "ejemplo",   // "ejemplo" o "firebase"
  usuario: null,       // usuario autenticado (Firebase Auth)
  miScore: null        // documento scores/{uid} del jugador actual
};

// ===== Contenido fijo del juego (lore, mundos, enemigos) =====
const MUNDOS = [
  { nombre: "Nivel 1 · Ciudad Industrial", sub: "Fábricas, tuberías y vapor",
    desc: "Los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, pero están custodiados por perros con mal genio. Corre entre plataformas, ductos de vapor y bodegas de harina sin detenerse.",
    amb: "Ambientada en la zona industrial de Morelia, Michoacán." },
  { nombre: "Nivel 2 · Centro de Morelia", sub: "Arcos, plaza y mercado",
    desc: "Del mercado a los Arcos: aceras llenas de vida, puestos de pan en cada esquina y cuervos que merodean por los techos esperando el descuido perfecto para robarte un pan.",
    amb: "Ambientada en el Centro Histórico de Morelia, Michoacán." }
];

const ENEMIGOS = [
  { nombre: "Perro del rumbo", rol: "Enemigo terrestre", peligro: 60,
    desc: "Patrulla los patios industriales. En cuanto te ve cruzar su territorio, corre tras ti y no se detiene fácilmente. Si te alcanza, te quita panes y vida." },
  { nombre: "Cuervo ladrón", rol: "Enemigo aéreo", peligro: 45,
    desc: "Vuela bajo entre los arcos del Centro y te arrebata un pan cuando menos lo esperas. Suerte esquivarlo: llega desde arriba y en silencio." },
  { nombre: "Jefe final", rol: "Jefe · en desarrollo", peligro: 100,
    desc: "Identidad en secreto: se rumorea que guarda el último pan de Morelia. Cuando su diseño esté listo, este espacio contará su historia." }
];

const COMO_JUGAR = [
  "Muévete con A/D o las flechas y salta con espacio (también funciona con control).",
  "Recoge panes: cada uno vale 10 puntos.",
  "Tienes 3 vidas: los perros y los cuervos te quitan una al tocarte.",
  "Si caes al vacío, la partida termina de inmediato.",
  "Llega a la meta para pasar al siguiente nivel y sumar tus puntos al ranking."
];

// ============================================================
// 3) CONEXIÓN CON FIREBASE (se activa al configurar FIREBASE_CONFIG)
// ============================================================
let fb = null; // { appMod, authMod, fsMod, auth, db }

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
    const db = fsMod.getFirestore(app);
    fb = { appMod, authMod, fsMod, auth, db };
    authMod.onAuthStateChanged(auth, u => {
      estado.usuario = u;
      cargarMiScore();
      navegar();
    });
    observarRanking();
  } catch (e) {
    console.warn("Firebase no disponible (¿sin conexión?):", e);
  }
}

/** Ranking global en vivo: colección scores ordenada por puntos. */
function observarRanking() {
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "scores"),
    fsMod.orderBy("puntos", "desc"),
    fsMod.limit(20)
  );
  fsMod.onSnapshot(q, snap => {
    estado.ranking = snap.docs.map(d => ({ nombre: d.data().nombre, puntos: d.data().puntos }));
    estado.fuente = "firebase";
    if (rutaActual() === "ranking") navegar();
  }, err => console.warn("Ranking:", err.message));
}

/** Progreso del jugador autenticado: documento scores/{uid}. */
function cargarMiScore() {
  if (!fb || !estado.usuario) { estado.miScore = null; return; }
  const { fsMod, db } = fb;
  const ref = fsMod.doc(db, "scores", estado.usuario.uid);
  fsMod.onSnapshot(ref, s => {
    estado.miScore = s.exists()
      ? s.data()
      : { puntos: 0, panes: 0, vidas: 0, nivel: "Aún sin jugar" };
    if (rutaActual() === "progreso") navegar();
  }, err => console.warn("Progreso:", err.message));
}

// ===== Login (correo y contraseña) =====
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

async function crearCuenta(correo, clave) {
  const { authMod, fsMod, auth, db } = fb;
  try {
    const cred = await authMod.createUserWithEmailAndPassword(auth, correo, clave);
    await fsMod.setDoc(fsMod.doc(db, "jugadores", cred.user.uid), {
      nombre: correo.split("@")[0],
      creado: fsMod.serverTimestamp()
    });
    return null;
  } catch (e) { return ERRORES_AUTH[e.code] || "No se pudo crear la cuenta: " + e.message; }
}

function salir() { fb.authMod.signOut(fb.auth); }

// ============================================================
// 4) PIEZAS REUTILIZABLES (funciones que devuelven HTML)
// ============================================================
const ICONO_LOGO = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4.5 18l4.8-4.8 3.4 3.4 3.1-3.1 3.7 3.7"/></svg>`;

const slot = (etiqueta, extra = "") =>
  `<figure class="slot ${extra}" role="img" aria-label="Espacio reservado para el logo: ${etiqueta}">
     ${ICONO_LOGO}<b>${etiqueta}</b><small>Logo por definir</small>
   </figure>`;

const stat = (valor, etiqueta) => `<div class="stat"><b>${valor}</b>${etiqueta}</div>`;
const chip = t => `<span class="chip">${t}</span>`;
const filaRanking = (j, i, max) =>
  `<div class="row"><b>${i + 1}</b><span>${j.nombre}</span><b>${j.puntos}</b>
   <div class="bar" style="width:${(j.puntos / max) * 100}%"></div></div>`;
const podio = (j, pos) =>
  `<div class="podio p${pos}"><b class="medalla">${pos}</b><span>${j.nombre}</span><b>${j.puntos} pts</b></div>`;

// ============================================================
// 5) VISTAS
// ============================================================
const vistas = {
  inicio: () => `
    <section class="hero">
      ${slot("Logo de Josh y los Panes", "xl")}
      <h1>Josh y los Panes</h1>
      <p class="lema">“Un día sin pan es un día perdido.”</p>
      <p class="intro">Juego de plataformas 2D inspirado en Morelia, Michoacán. Acompaña a Josh por la Ciudad Industrial y el Centro Histórico recogiendo panes mientras esquiva perros y cuervos, y prepárate para el jefe final.</p>
      <div class="acciones">
        <a class="btn" href="#juego">Conoce el juego</a>
        <a class="btn alt" href="#ranking">Ver ranking</a>
        <button class="btn alt" id="instalar" hidden>Instalar app</button>
      </div>
      <div class="chips centro">${chip("2 mundos")}${chip("3 enemigos")}${chip("1 jefe final en camino")}${chip("Hecho en Unity")}</div>
    </section>`,

  juego: () => `
    <h2>El juego</h2>
    <p class="intro">Josh es famoso en su cuadra por dos cosas: llegar tarde a todos lados y su amor infinito al pan dulce. Una mañana la alacena amaneció vacía: la panadería de la esquina cerró por remodelación y el reparto no llega hasta la tarde. Josh no lo pensó dos veces: tomó su mochila y salió a llenarla de panes.</p>
    <p class="intro">El camino pasa por la Ciudad Industrial, donde los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, custodiados por perros con mal genio. Después cruza al Centro Histórico de Morelia, donde los cuervos aprendieron a robar panes de las manos distraídas. Y en algún punto de la ciudad espera algo más grande: el jefe que guarda el último pan.</p>

    <h3>Mundos</h3>
    ${MUNDOS.map(m => `
      <article class="card">
        ${slot("Logo de " + m.nombre.split(" · ")[1], "md")}
        <h4>${m.nombre}</h4>
        <p class="sub">${m.sub}</p>
        <p>${m.desc}</p>
        <p class="amb">${m.amb}</p>
      </article>`).join("")}
    <article class="card breve">
      ${slot("Logo del jefe final", "md")}
      <h4>Jefe final · Próximamente</h4>
      <p class="sub">Identidad en secreto</p>
      <p>El guardián del último pan de Morelia sigue en desarrollo. Cuando el diseño esté listo, este espacio contará su historia y su arena de batalla.</p>
    </article>

    <h3>Enemigos</h3>
    ${ENEMIGOS.map(e => `
      <article class="card ficha">
        ${slot("Logo de " + e.nombre, "md")}
        <div class="ficha-info">
          <h4>${e.nombre}</h4>
          <p class="sub">${e.rol}</p>
          <p>${e.desc}</p>
          <div class="peligro">
            <span>Peligro ${e.peligro}/100</span>
            <div class="bar-peligro" style="width:${e.peligro}%"></div>
          </div>
        </div>
      </article>`).join("")}

    <h3>Cómo se juega</h3>
    <ol class="pasos">${COMO_JUGAR.map(p => `<li>${p}</li>`).join("")}</ol>`,

  ranking: () => {
    const max = Math.max(...estado.ranking.map(j => j.puntos), 1);
    const top = estado.ranking.slice(0, 3);
    const podios = top.length === 3
      ? `<div class="podios">${podio(top[1], 2)}${podio(top[0], 1)}${podio(top[2], 3)}</div>` : "";
    const hayPodio = top.length === 3;
    const resto = (hayPodio ? estado.ranking.slice(3) : estado.ranking)
    .map((j, i) => filaRanking(j, i + (hayPodio ? 3 : 0), max)).join("");
    const origen = estado.fuente === "firebase"
      ? `<p class="nota">Estás viendo los puntajes reales de la base de datos, en vivo.</p>`
      : `<p class="nota">Datos de ejemplo. Con la configuración de Firebase (ver guía), aquí aparecen los puntajes reales y en vivo de todos los jugadores.</p>`;
    return `<h2>Ranking de panaderos</h2>${podios}${resto}${origen}`;
  },

  progreso: () => {
    // Sin Firebase configurado: datos de ejemplo + aviso
    if (!fb) {
      const p = estado.progreso;
      return `<h2>Mi progreso</h2>
        <div class="stats">
          ${stat(p.panes, "panes recogidos")}${stat(p.vidas, "vidas")}${stat(p.puntos, "puntos")}
        </div>
        <p>Nivel actual: <b>${p.nivel}</b>.</p>
        <p class="nota">Datos de ejemplo. Pega la configuración de tu proyecto Firebase al inicio de <b>app.js</b> (ver guía) para activar el login y tu progreso real.</p>`;
    }
    // Con Firebase pero sin sesión: formulario de login
    if (!estado.usuario) {
      return `<h2>Mi progreso</h2>
        <p>Entra con tu cuenta para ver tus panes, vidas y puntos reales sincronizados desde el juego.</p>
        <form id="form-login" class="card login">
          <label for="correo">Correo</label>
          <input type="email" id="correo" required autocomplete="email">
          <label for="clave">Contraseña</label>
          <input type="password" id="clave" required minlength="6" autocomplete="current-password">
          <p id="msg-login" class="error" hidden></p>
          <div class="acciones">
            <button class="btn" type="submit">Entrar</button>
            <button class="btn alt" type="button" id="crear-cuenta">Crear cuenta</button>
          </div>
        </form>`;
    }
    // Con sesión: progreso real en vivo
    const s = estado.miScore;
    const cuerpo = s
      ? `<div class="stats">
           ${stat(s.panes ?? 0, "panes recogidos")}${stat(s.vidas ?? 0, "vidas")}${stat(s.puntos ?? 0, "puntos")}
         </div>
         <p>Nivel alcanzado: <b>${s.nivel ?? "Aún sin jugar"}</b>.</p>
         <p class="nota">Sesión: <b>${estado.usuario.email}</b>. El juego actualiza estos datos al terminar un nivel o una partida.</p>`
      : `<p>Cargando tu progreso...</p>`;
    return `<h2>Mi progreso</h2>${cuerpo}
      <button class="btn alt" id="cerrar-sesion">Cerrar sesión</button>`;
  },

  acerca: () => `
    <h2>Acerca del juego</h2>
    <p>Josh y los Panes es un juego de plataformas 2D desarrollado en Unity, con niveles inspirados en lugares reales de Morelia, Michoacán: la Ciudad Industrial y el Centro Histórico.</p>
    <p>Esta página es la <b>PWA compañera</b> del juego: aquí consultas el ranking global, tu progreso y las novedades, incluso sin conexión. La misma información vive en la app de Android y en el juego, conectados por un login compartido en Firebase.</p>
    <h3>Tecnología</h3>
    <div class="chips">${chip("Unity 2D")}${chip("PWA sin conexión")}${chip("App Android · Kotlin + Compose")}${chip("Firebase Auth y Firestore")}</div>
    <h3>Identidad</h3>
    <div class="duo">
      ${slot("Logo horizontal de la marca", "md")}
      ${slot("Ícono de la app", "md")}
    </div>
    <p class="nota">Espacios reservados para los logos oficiales: se muestran vacíos hasta que el arte esté listo.</p>
    <p class="version">Versión 0.3 · Morelia, Michoacán</p>`
};

const TITULOS = { inicio: "Inicio", juego: "El juego", ranking: "Ranking", progreso: "Mi progreso", acerca: "Acerca" };
const rutaActual = () => location.hash.slice(1) in vistas ? location.hash.slice(1) : "inicio";

function navegar() {
  const ruta = rutaActual();
  const view = document.getElementById("view");
  view.innerHTML = vistas[ruta]();
  window.scrollTo(0, 0);
  document.querySelectorAll("#nav a").forEach(a => {
    const activa = a.getAttribute("href") === "#" + ruta;
    a.classList.toggle("activo", activa);
    if (activa) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  });
  document.title = "Josh y los Panes · " + TITULOS[ruta];
  conectarEventos(ruta);
  conectarInstalar();
}

/** Conecta los eventos de los elementos dinámicos de cada vista. */
function conectarEventos(ruta) {
  if (ruta === "progreso") {
    const form = document.getElementById("form-login");
    if (form) {
      const msg = document.getElementById("msg-login");
      const mostrar = e => { if (e) { msg.textContent = e; msg.hidden = false; } };
      form.addEventListener("submit", async ev => {
        ev.preventDefault();
        const e = await entrar(
          document.getElementById("correo").value.trim(),
          document.getElementById("clave").value);
        mostrar(e);
      });
      document.getElementById("crear-cuenta").onclick = async () => {
        const e = await crearCuenta(
          document.getElementById("correo").value.trim(),
          document.getElementById("clave").value);
        mostrar(e);
      };
    }
    const salirBtn = document.getElementById("cerrar-sesion");
    if (salirBtn) salirBtn.onclick = salir;
  }
}
window.addEventListener("hashchange", navegar);

// ===== Instalación (beforeinstallprompt) =====
let promptInstalar = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstalar = e; conectarInstalar(); });
function conectarInstalar() {
  const b = document.getElementById("instalar");
  if (!b || !promptInstalar) return;
  b.hidden = false;
  b.onclick = async () => { promptInstalar.prompt(); await promptInstalar.userChoice; promptInstalar = null; b.hidden = true; };
}

// ===== Aviso sin conexión y registro del Service Worker =====
const aviso = () => (document.getElementById("net").hidden = navigator.onLine);
window.addEventListener("online", aviso); window.addEventListener("offline", aviso);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("service-worker.js");
aviso(); navegar(); conectarFirebase();
