const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCj9EFD35QoowMRU4qd9MPNnaew9LXS6Xw",
  authDomain: "migajas-99d8b.firebaseapp.com",
  projectId: "migajas-99d8b",
  storageBucket: "migajas-99d8b.firebasestorage.app",
  messagingSenderId: "625665267622",
  appId: "1:625665267622:web:7bc11c4f4c2cdde8fbe167"
};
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
  partidas: []   // historial de partidas (jugadores/{uid}/partidas)
};

const MUNDOS = [
  { nombre: "Nivel 1 · Ciudad Industrial", sub: "Fábricas, tuberías y vapor", img: "img/nivel1_industrial.webp",
    desc: "Los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, pero están custodiados por perros con mal genio. Corre entre plataformas, ductos de vapor y bodegas de harina sin detenerse.",
    amb: "Ambientada en la zona industrial de Morelia, Michoacán." },
  { nombre: "Nivel 2 · Centro de Morelia", sub: "Arcos, plaza y mercado", img: "img/nivel2_catedral.webp",
    desc: "Del mercado a los Arcos: aceras llenas de vida, puestos de pan en cada esquina y cuervos que merodean por los techos esperando el descuido perfecto para robarte un pan.",
    amb: "Ambientada en el Centro Histórico de Morelia, Michoacán." }
];

const ENEMIGOS = [
  { nombre: "Perro del rumbo", rol: "Enemigo terrestre", peligro: 60, img: "img/enemigo_perro.png",
    desc: "Patrulla los patios industriales. En cuanto te ve cruzar su territorio, corre tras ti y no se detiene fácilmente. Si te alcanza, te quita panes y vida." },
  { nombre: "Cuervo ladrón", rol: "Enemigo aéreo", peligro: 45, img: "img/enemigo_cuervo.png",
    desc: "Vuela bajo entre los arcos del Centro y te arrebata un pan cuando menos lo esperas. Suerte esquivarlo: llega desde arriba y en silencio." }
];

const COMO_JUGAR = [
  "Muévete con A/D o las flechas y salta con espacio (también funciona con control).",
  "Recoge panes: cada uno vale 10 puntos.",
  "Tienes 3 vidas: los perros y los cuervos te quitan una al tocarte.",
  "Si caes al vacío, la partida termina de inmediato.",
  "Llega a la meta para pasar al siguiente nivel y sumar tus puntos al ranking."
];

// NUEVO v0.7: elenco completo de personajes (antes solo enemigos)
const ELENCO = [
  { nombre: "Josh", rol: "El héroe panadero", img: "img/josh.png", chips: ["3 vidas", "Salto con coyote time"],
    desc: "Famoso en su cuadra por llegar tarde a todos lados y por su amor infinito al pan dulce. Una mañana la alacena amaneció vacía y no lo pensó dos veces: mochila al hombro y a llenarla de panes entre fábricas, puentes y azoteas." },
  { nombre: "Jefe Enojón", rol: "El jefe final", img: "img/jefe_perro.png", chips: ["5 vidas", "Se acelera con cada golpe"],
    desc: "El perro guardián del último pan de Morelia. Cada pisotón que le das lo hace más rápido y más furioso, y su arena al final del Centro Histórico es la única puerta hacia la victoria." },
  { nombre: "Perro del rumbo", rol: "Enemigo terrestre", img: "img/enemigo_perro.png", peligro: 60,
    desc: "Patrulla los patios industriales. En cuanto te ve cruzar su territorio, corre tras ti y no se detiene fácilmente. Si te alcanza, te quita panes y vida." },
  { nombre: "Cuervo ladrón", rol: "Enemigo aéreo", img: "img/enemigo_cuervo.png", peligro: 45,
    desc: "Vuela bajo entre los arcos del Centro y te arrebata un pan cuando menos lo esperas. Suerte esquivarlo: llega desde arriba y en silencio." }
];

// NUEVO v0.7: preguntas frecuentes
const PREGUNTAS = [
  { p: "¿Es gratis?", r: "Sí. Migajas es gratuito y esta PWA también: sin compras y sin anuncios." },
  { p: "¿Funciona sin internet?", r: "Sí. La PWA guarda una copia en tu celular o computadora, así que puedes abrirla sin conexión y leer todo sobre el juego. Lo que sí necesita internet es traer el ranking y tu progreso en vivo; en cuanto vuelve la red, se actualiza sola." },
  { p: "¿Cómo la instalo en mi celular?", r: "En Android (Chrome): menú de los tres puntos → “Instalar aplicación” o “Añadir a pantalla de inicio”. En iPhone (Safari): botón Compartir → “Agregar a inicio”. Cuando tu navegador lo permite, aquí también aparece un botón “Instalar app”." },
  { p: "¿Dónde se guardan mis puntajes?", r: "En Firebase, con la misma cuenta que usas en el juego de Unity y en la app de Android. Por eso tu mejor partida y tus últimas 10 partidas aparecen aquí sin que hagas nada." },
  { p: "¿Quién es el jefe final?", r: "El Jefe Enojón: el perro guardián del último pan. Tiene 5 vidas, se enoja y acelera con cada pisotón que le das. Al vencerlo, la meta del Centro de Morelia por fin se abre." }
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
    const db = fsMod.getFirestore(app);
    fb = { appMod, authMod, fsMod, auth, db };
    authMod.onAuthStateChanged(auth, u => {
      estado.usuario = u;
      cargarMiScore();
      escucharPerfil();
      escucharPartidas();
      navegar();
    });
    observarRanking();
  } catch (e) {
    console.warn("Firebase no disponible (¿sin conexión?):", e);
  }
}

function observarRanking() {
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "scores"),
    fsMod.orderBy("puntos", "desc"),
    fsMod.limit(20)
  );
  fsMod.onSnapshot(q, snap => {
    estado.ranking = snap.docs.map(d => {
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
    estado.fuente = "firebase";
    if (rutaActual() === "ranking") navegar();
  }, err => console.warn("Ranking:", err.message));
}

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

function escucharPerfil() {
  if (!fb || !estado.usuario) { estado.perfil = null; return; }
  const { fsMod, db } = fb;
  const ref = fsMod.doc(db, "jugadores", estado.usuario.uid);
  fsMod.onSnapshot(ref, s => {
    estado.perfil = s.exists() ? s.data() : null;
    if (["perfil", "ranking"].includes(rutaActual())) navegar();
  }, err => console.warn("Perfil:", err.message));
}

// Historial de partidas del jugador (ultimas 10). Cada entrada la escribe
// el juego de Unity (FirebaseGuardado v2) al terminar un nivel o perder.
function escucharPartidas() {
  if (!fb || !estado.usuario) { estado.partidas = []; return; }
  const { fsMod, db } = fb;
  const q = fsMod.query(
    fsMod.collection(db, "jugadores", estado.usuario.uid, "partidas"),
    fsMod.orderBy("fecha", "desc"),
    fsMod.limit(10)
  );
  fsMod.onSnapshot(q, snap => {
    estado.partidas = snap.docs.map(d => d.data());
    if (["perfil", "progreso"].includes(rutaActual())) navegar();
  }, err => console.warn("Partidas:", err.message));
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

// NUEVO v0.7: cinta de papel picado para el hero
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

const slot = (etiqueta, extra = "", src = "") => src
  ? `<figure class="slot con-img ${extra}">
       <img src="${src}" alt="${etiqueta}" ${extra.startsWith("xl") ? "" : 'loading="lazy"'}>
     </figure>`
  : `<figure class="slot ${extra}" role="img" aria-label="Espacio reservado para el logo: ${etiqueta}">
       ${ICONO_LOGO}<b>${etiqueta}</b><small>Logo por definir</small>
     </figure>`;

const stat = (valor, etiqueta) => `<div class="stat"><b>${valor}</b>${etiqueta}</div>`;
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

const filaRanking = (j, i, max) => {
  const soyYo = estado.usuario && (j.uid === estado.usuario.uid || j.nombre === nombreJugadorActual());
  const fecha = j.fecha ? new Date(j.fecha).toLocaleDateString("es-MX") : "";
  const meta = [j.nivel && j.nivel !== "Aún sin jugar" ? j.nivel : "", fecha].filter(Boolean).join(" · ");
  return `<div class="row${soyYo ? " yo" : ""}">
    <b class="pos">${i + 1}</b>
    ${avatar(j.nombre)}
    <span class="r-nombre">${j.nombre}${soyYo ? ' <em class="tu">tú</em>' : ""}</span>
    <span class="r-meta">${meta}</span>
    <b class="r-pts">${j.puntos}</b>
    <div class="bar" style="width:${(j.puntos / max) * 100}%"></div>
  </div>`;
};
const podio = (j, pos) =>
  `<div class="podio p${pos}"><b class="medalla">${pos}</b>${avatar(j.nombre, "grande")}<span>${j.nombre}</span><b>${j.puntos} pts</b></div>`;

// NUEVO v0.7: tarjeta de personaje (elenco completo)
const fichaPersona = e => `
  <article class="card ficha">
    ${slot(e.nombre, "md sprite", e.img)}
    <div class="ficha-info">
      <h4>${e.nombre}</h4>
      <p class="sub">${e.rol}</p>
      <p>${e.desc}</p>
      ${e.chips ? `<div class="chips">${e.chips.map(chip).join("")}</div>` : ""}
      ${e.peligro ? `<div class="peligro">
          <span>Peligro ${e.peligro}/100</span>
          <div class="bar-peligro" style="width:${e.peligro}%"></div>
        </div>` : ""}
    </div>
  </article>`;

const seccionFAQ = () => `
  <h3>Preguntas rápidas</h3>
  ${PREGUNTAS.map(q => `<details class="faq"><summary>${q.p}</summary><p>${q.r}</p></details>`).join("")}`;

// NUEVO v0.7: grafica de "mi progreso" con las ultimas partidas
function dibujarGrafica(id) {
  const cv = document.getElementById(id);
  if (!cv || !estado.partidas.length) return;

  const datos = estado.partidas.slice().reverse();   // orden cronologico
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
  if (!estado.partidas.length) {
    return `<p class="nota">Cuando juegues con tu sesión iniciada, aquí verás la curva de tus últimas partidas: cada barra de puntos cuenta una historia.</p>`;
  }
  return `<canvas id="grafica-progreso" class="grafica" role="img"
    aria-label="Gráfica de puntos de tus últimas ${estado.partidas.length} partidas"></canvas>
    <p class="nota">Cada punto es una partida (tus últimas ${estado.partidas.length}): la línea muestra cómo va tu puntaje. ¿Va para arriba? A la panadería se le respeta.</p>`;
};

const vistas = {
  inicio: () => `
    <section class="hero">
      ${PAPEL_PICADO}
      ${slot("Logo de Migajas", "xl", "img/logo_migajas.webp")}
      <h1>Migajas</h1>
      <p class="lema">“Un día sin pan es un día perdido.”</p>
      <p class="intro">Juego de plataformas 2D inspirado en Morelia, Michoacán. Acompaña a Josh por la Ciudad Industrial y el Centro Histórico recogiendo panes mientras esquiva perros y cuervos… y cuídate del Jefe Enojón.</p>
      <div class="acciones">
        <a class="btn grande" href="#juego">¡Quiero jugar!</a>
        <a class="btn alt" href="#ranking">Ver ranking</a>
        <button class="btn alt" id="instalar" hidden>Instalar app</button>
      </div>
      <div class="chips centro">${chip("Gratis")}${chip("Funciona sin conexión")}${chip("Hecho en Morelia")}${chip("2 mundos · 1 jefe")}</div>
    </section>`,

  juego: () => `
    <h2>El juego</h2>
    <p class="intro">Josh es famoso en su cuadra por dos cosas: llegar tarde a todos lados y su amor infinito al pan dulce. Una mañana la alacena amaneció vacía: la panadería de la esquina cerró por remodelación y el reparto no llega hasta la tarde. Josh no lo pensó dos veces: tomó su mochila y salió a llenarla de panes.</p>
    <p class="intro">El camino pasa por la Ciudad Industrial, donde los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, custodiados por perros con mal genio. Después cruza al Centro Histórico de Morelia, donde los cuervos aprendieron a robar panes de las manos distraídas. Y en algún punto de la ciudad espera algo más grande: el jefe que guarda el último pan.</p>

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
    <ol class="pasos">${COMO_JUGAR.map(p => `<li>${p}</li>`).join("")}</ol>

    ${seccionFAQ()}`,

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
    if (!fb) {
      const p = estado.progreso;
      return `<h2>Mi progreso</h2>
        <div class="stats">
          ${stat(p.panes, "panes recogidos")}${stat(p.vidas, "vidas")}${stat(p.puntos, "puntos")}
        </div>
        <p>Nivel actual: <b>${p.nivel}</b>.</p>
        <p class="nota">Datos de ejemplo. Pega la configuración de tu proyecto Firebase al inicio de <b>app.js</b> (ver guía) para activar el login y tu progreso real.</p>`;
    }
    if (!estado.usuario) {
      return `<h2>Mi progreso</h2>
        <p>Entra con tu cuenta para ver tus panes, vidas y puntos reales sincronizados desde el juego.</p>
        <a class="btn" href="#perfil">Ir a tu perfil para entrar</a>
        <p class="nota">¿Aún no tienes cuenta? Desde <b>Tu perfil</b> puedes crearla y elegir con qué nombre te verán en el ranking.</p>`;
    }
    const s = estado.miScore;
    const cuerpo = s
      ? `<div class="stats">
           ${stat(s.panes ?? 0, "panes recogidos")}${stat(s.vidas ?? 0, "vidas")}${stat(s.puntos ?? 0, "puntos")}
         </div>
         <p>Nivel alcanzado: <b>${s.nivel ?? "Aún sin jugar"}</b>.</p>
         <h3>Tu curva de partidas</h3>
         ${bloqueGrafica()}
         <p class="nota">Sesión: <b>${estado.usuario.email}</b>. El juego actualiza estos datos al terminar un nivel o una partida.</p>`
      : `<p>Cargando tu progreso...</p>`;
    return `<h2>Mi progreso</h2>${cuerpo}`;
  },

  perfil: () => {
    if (!fb) {
      return `<h2>Tu perfil</h2>
        <p class="nota">Aquí gestionas tu cuenta de jugador: nombre, datos y sesión. Si el ranking muestra puntajes en vivo, esta pantalla funciona al instante; si no, revisa tu conexión.</p>`;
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
    const puesto = pos >= 0
      ? `Vas en el <b>puesto ${pos + 1}</b> del ranking global.`
      : "Aún no apareces en el ranking: termina un nivel en el juego para sumar puntos.";
    const partidasJugadas = estado.partidas.length
      ? estado.partidas[0].partidasTotales ?? estado.partidas.length
      : 0;
    const numeros = s
      ? `<div class="stats">
           ${stat(s.puntos ?? 0, "mejor puntaje")}${stat(s.panes ?? 0, "panes recogidos")}${stat(partidasJugadas, "partidas registradas")}${stat(pos >= 0 ? "#" + (pos + 1) : "—", "puesto en el ranking")}
         </div>
         <h3>Tu curva de partidas</h3>
         ${bloqueGrafica()}
         <p>Tu mejor partida suma <b>${s.puntos ?? 0} puntos</b>, con <b>${s.panes ?? 0} panes</b> recogidos, y llegaste hasta <b>${s.nivel ?? "el inicio"}</b>.</p>`
      : `<p>Cargando tus números...</p>`;
    const partidas = estado.partidas.length
      ? `<div class="lista-partidas">
           ${estado.partidas.map(p => {
             const f = p.fecha && p.fecha.toDate ? p.fecha.toDate() : null;
             const cuando = f ? f.toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
             return `<div class="partida">
               <span class="ptos"><b>${p.puntos ?? 0}</b> pts</span>
               <span class="panes">${p.panes ?? 0} panes</span>
               <span class="niv">${p.nivel ?? ""}</span>
               <span class="fec">${cuando}</span>
             </div>`;
           }).join("")}
         </div>
         <p class="nota">Se muestran tus últimas 10 partidas: cada nivel terminado (o perdido) queda registrado.</p>`
      : `<p class="nota">Aún no hay partidas registradas. Juega en Unity con tu sesión iniciada: al terminar un nivel o perder, la partida aparecerá aquí.</p>`;
    return `<h2>Tu perfil</h2>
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
      <h3>Tus partidas</h3>
      ${partidas}
      <div class="acciones">
        <button class="btn alt" id="compartir">Compartir mi puntaje</button>
        <button class="btn alt" id="cerrar-sesion">Cerrar sesión</button>
      </div>`;
  },

  acerca: () => `
    <h2>Acerca del juego</h2>
    <p>Josh y los Panes es un juego de plataformas 2D desarrollado en Unity, con niveles inspirados en lugares reales de Morelia, Michoacán: la Ciudad Industrial y el Centro Histórico.</p>
    <p>Esta página es la <b>PWA compañera</b> del juego: aquí consultas el ranking global, tu progreso y las novedades, incluso sin conexión. La misma información vive en la app de Android y en el juego, conectados por un login compartido en Firebase.</p>
    <h3>Tecnología</h3>
    <div class="chips">${chip("Unity 2D")}${chip("PWA sin conexión")}${chip("App Android · Kotlin + Compose")}${chip("Firebase Auth y Firestore")}</div>
    <h3>Identidad</h3>
    <div class="duo">
      ${slot("Kamalon Games", "md banner", "img/logo_kamalon.webp")}
      ${slot("Ícono de la app", "md sprite", "img/icono_concha.png")}
    </div>
    ${seccionFAQ()}
    <p class="version">Versión 0.7 · Hecho con cariño en Morelia, Michoacán</p>`
};

const TITULOS = { inicio: "Inicio", juego: "El juego", ranking: "Ranking", progreso: "Mi progreso", perfil: "Tu perfil", acerca: "Acerca" };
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
  document.title = "Migajas · " + TITULOS[ruta];
  conectarEventos(ruta);
  conectarInstalar();
  // NUEVO v0.7: pintar la grafica de progreso si esta pantalla la trae
  if (["perfil", "progreso"].includes(ruta)) dibujarGrafica("grafica-progreso");
}

function conectarEventos(ruta) {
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

// v0.7: redibujar la grafica si la ventana cambia de tamano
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
aviso(); navegar(); conectarFirebase();
