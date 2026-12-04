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
  miTop10: null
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
    estado.ranking = snap.docs.map(d => ({ nombre: d.data().nombre, puntos: d.data().puntos }));
    estado.fuente = "firebase";
    if (rutaActual() === "ranking") navegar();
  }, err => console.warn("Ranking:", err.message));
}

function cargarMiScore() {
  if (!fb || !estado.usuario) { estado.miScore = null; estado.miTop10 = null; return; }
  const { fsMod, db } = fb;
  const uid = estado.usuario.uid;
  fsMod.onSnapshot(fsMod.doc(db, "scores", uid), s => {
    estado.miScore = s.exists()
      ? s.data()
      : { puntos: 0, panes: 0, vidas: 0, nivel: "Aún sin jugar" };
    if (rutaActual() === "progreso") navegar();
  }, err => console.warn("Progreso:", err.message));

  // Top 10 personal: se guardan TODAS las partidas (con fecha) y aqui
  // se muestran las 10 mejores. Una sola consulta lee solo 10 documentos.
  const q = fsMod.query(
    fsMod.collection(db, "scores", uid, "partidas"),
    fsMod.orderBy("puntos", "desc"),
    fsMod.limit(10)
  );
  fsMod.onSnapshot(q, snap => {
    estado.miTop10 = snap.docs.map(d => {
      const x = d.data();
      const f = x.fecha && typeof x.fecha.toDate === "function" ? x.fecha.toDate() : null;
      const fecha = f
        ? f.toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" }) +
          " " + f.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })
        : "—";
      return {
        puntos: x.puntos ?? 0,
        panes: x.panes ?? 0,
        vidas: x.vidas ?? 0,
        completado: !!x.completado,
        fecha: fecha
      };
    });
    if (rutaActual() === "progreso") navegar();
  }, err => console.warn("Top 10:", err.message));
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

const ICONO_LOGO = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="M4.5 18l4.8-4.8 3.4 3.4 3.1-3.1 3.7 3.7"/></svg>`;

const slot = (etiqueta, extra = "", src = "") => src
  ? `<figure class="slot con-img ${extra}">
       <img src="${src}" alt="${etiqueta}" ${extra.startsWith("xl") ? "" : 'loading="lazy"'}>
     </figure>`
  : `<figure class="slot ${extra}" role="img" aria-label="Espacio reservado para el logo: ${etiqueta}">
       ${ICONO_LOGO}<b>${etiqueta}</b><small>Logo por definir</small>
     </figure>`;

const stat = (valor, etiqueta) => `<div class="stat"><b>${valor}</b>${etiqueta}</div>`;
const chip = t => `<span class="chip">${t}</span>`;
const filaRanking = (j, i, max) =>
  `<div class="row"><b>${i + 1}</b><span>${j.nombre}</span><b>${j.puntos}</b>
   <div class="bar" style="width:${(j.puntos / max) * 100}%"></div></div>`;
const podio = (j, pos) =>
  `<div class="podio p${pos}"><b class="medalla">${pos}</b><span>${j.nombre}</span><b>${j.puntos} pts</b></div>`;

const vistas = {
  inicio: () => `
    <section class="hero">
      ${slot("Logo de Migajas", "xl", "img/logo_migajas.webp")}
      <h1>Migajas</h1>
      <p class="lema">“Un día sin pan es un día perdido.”</p>
      <p class="intro">Juego de plataformas 2D inspirado en Morelia, Michoacán. Acompaña a Josh por la Ciudad Industrial y el Centro Histórico recogiendo panes mientras esquiva perros y cuervos, y prepárate para el jefe final.</p>
      <div class="acciones">
        <a class="btn" href="#juego">Conoce el juego</a>
        <a class="btn alt" href="#ranking">Ver ranking</a>
        <button class="btn alt" id="instalar" hidden>Instalar app</button>
      </div>
      <div class="chips centro">${chip("2 mundos")}${chip("2 enemigos")}${chip("1 jefe final en camino")}${chip("Hecho en Unity")}</div>
    </section>`,

  juego: () => `
    <h2>El juego</h2>
    <p class="intro">Josh es famoso en su cuadra por dos cosas: llegar tarde a todos lados y su amor infinito al pan dulce. Una mañana la alacena amaneció vacía: la panadería de la esquina cerró por remodelación y el reparto no llega hasta la tarde. Josh no lo pensó dos veces: tomó su mochila y salió a llenarla de panes.</p>
    <p class="intro">El camino pasa por la Ciudad Industrial, donde los patios de las fábricas esconden conchas y cuernos entre cajas y tuberías, custodiados por perros con mal genio. Después cruza al Centro Histórico de Morelia, donde los cuervos aprendieron a robar panes de las manos distraídas. Y en algún punto de la ciudad espera algo más grande: el jefe que guarda el último pan.</p>

    <article class="card ficha">
      <div class="josh-escena"><div class="josh-anim" role="img" aria-label="Sprite de Josh caminando"></div></div>
      <div class="ficha-info">
        <h4>Josh</h4>
        <p class="sub">Protagonista · animado con su sprite real</p>
        <p>Famoso en su cuadra por llegar tarde a todo y por su amor infinito al pan dulce. Cuando la alacena amaneció vacía, tomó su mochila y salió a llenarla de panes por toda Morelia. Aquí lo ves caminar con la misma animación de 7 cuadros del juego.</p>
      </div>
    </article>

    <h3>Mundos</h3>
    ${MUNDOS.map(m => `
      <article class="card">
        ${slot(m.nombre, "md banner", m.img)}
        <h4>${m.nombre}</h4>
        <p class="sub">${m.sub}</p>
        <p>${m.desc}</p>
        <p class="amb">${m.amb}</p>
      </article>`).join("")}
    <article class="card breve">
      ${slot("Jefe final", "md sprite", "img/jefe_perro.png")}
      <h4>Jefe final</h4>
      <p class="sub">Identidad en secreto</p>
      <p>El guardián del último pan de Morelia sigue en desarrollo. Cuando el diseño esté listo, este espacio contará su historia y su arena de batalla.</p>
    </article>

    <h3>Enemigos</h3>
    ${ENEMIGOS.map(e => `
      <article class="card ficha">
        ${slot(e.nombre, "md sprite", e.img)}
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
    const s = estado.miScore;
    const top10 = estado.miTop10;
    let bloqueTop = "";
    if (!top10) {
      bloqueTop = `<p class="nota">Cargando tus partidas...</p>`;
    } else if (top10.length === 0) {
      bloqueTop = `<p class="nota">Todavía no hay partidas guardadas. Juega en el juego: al terminar (ganes o pierdas), la partida se guarda sola con su fecha y aquí aparecen tus 10 mejores.</p>`;
    } else {
      bloqueTop = `
        <h3>Tus 10 mejores partidas</h3>
        <ol class="top10">${top10.map(p => `
          <li>
            <span class="pts">${p.puntos} pts</span>
            <span class="detalle">${p.panes} panes · ${p.vidas} vidas${p.completado ? ' · <b class="oro">¡ganado!</b>' : ""}</span>
            <span class="fecha">${p.fecha}</span>
          </li>`).join("")}</ol>
        <p class="nota">Se guardan todas tus partidas y aquí están tus 10 mejores, ordenadas por puntos y con su fecha.</p>`;
    }
    const cuerpo = s
      ? `<div class="stats">
           ${stat(s.panes ?? 0, "panes recogidos")}${stat(s.vidas ?? 0, "vidas")}${stat(s.puntos ?? 0, "puntos")}
         </div>
         <p>Nivel alcanzado: <b>${s.nivel ?? "Aún sin jugar"}</b>.</p>
         <p class="nota">Sesión: <b>${estado.usuario.email}</b>. El juego guarda cada partida completa (con fecha) al ganar o al quedarte sin vidas.</p>
         ${bloqueTop}`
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
      ${slot("Kamalon Games", "md banner", "img/logo_kamalon.webp")}
      ${slot("Ícono de la app", "md sprite", "img/icono_concha.png")}
    </div>
    <p class="version">Versión 0.4 · Morelia, Michoacán</p>`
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
