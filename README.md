# Migajas — Josh y los Panes · PWA compañera

PWA oficial del juego de plataformas 2D **Migajas: Josh y los Panes** (desarrollado en Unity),
ambientado en Morelia, Michoacán. Aquí se consulta el ranking global, el progreso de los
jugadores y se gestiona la cuenta.

## Novedades v0.5
- **Tus partidas** en el perfil: las últimas 10 partidas guardadas por el juego
  (puntos, panes, nivel y fecha), más los números con contexto.
- Requiere publicar las reglas de Firestore v2 y el juego con FirebaseGuardado v2.

## Novedades v0.4

1. **Instalación como app propia**: el manifest ahora tiene `id` único (`migajas-josh-panes-v1`),
   nombre "Migajas — Josh y los Panes" y `start_url` distinto. Ya no se confunde con
   instalaciones anteriores (desinstala la PWA vieja antes de reinstalar).
2. **Perfil de jugador** (`#perfil`): avatar con la inicial, nombre, correo, fecha de ingreso,
   puesto en el ranking, cambiar nombre y cerrar sesión. El login / registro vive aquí.
3. **Registro con nombre de jugador**: al crear cuenta aparece el campo
   "¿Cómo quieres que se conozca tu cuenta?" (igual que en el juego Unity). Se guarda como
   `displayName` de Firebase Auth y en Firestore en `jugadores/{uid}`
   (`nombre`, `correo`, `creado`, `mejorPuntaje`, `partidas`).
4. **Ranking con info del jugador**: cada fila muestra avatar con inicial, nombre,
   nivel alcanzado y fecha del puntaje (si el juego los guarda), y tu propia fila
   se resalta con "tú". El podio también lleva avatar.
5. **Service worker v8**: ignora Firebase/Google (arreglo del error de Firestore) y usa
   red primero con caché de respaldo, así tus cambios se ven al recargar cuando hay internet.

## Vistas

| Ruta | Contenido |
|---|---|
| `#inicio` | Portada con lema, botones y datos rápidos del juego |
| `#juego` | Historia, los 2 mundos, enemigos y cómo se juega |
| `#ranking` | Podio top 3 + lista global con avatar, nivel y fecha |
| `#progreso` | Panes, vidas y puntos del jugador actual |
| `#perfil` | Cuenta: entrar, registrarse con nombre, cambiar nombre, cerrar sesión |
| `#acerca` | Sobre el proyecto, tecnologías e identidad de marca |

## Colecciones Firestore usadas

- `scores/{uid}` — puntajes (escritos por el juego): `nombre`, `puntos`, `panes`, `vidas`, `nivel`, y opcional `fecha`.
- `jugadores/{uid}` — perfil del jugador (escrito al registrarse): `nombre`, `correo`, `creado`, `mejorPuntaje`, `partidas`.

> Nota: el ranking lee lo que exista; si un documento no tiene `nivel` o `fecha`,
> simplemente no se muestran en esa fila.

## Probar en local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

La instalación como app solo se ofrece en `localhost` o HTTPS (limitación del navegador,
no del código).

## Actualizar la versión

1. Cambia lo que quieras en `app.js` / `styles.css` / `index.html`.
2. Sube `const CACHE = "josh-panes-vN"` (v9, v10…) en `service-worker.js` para forzar la
   actualización de la copia sin conexión.
3. Con la estrategia "red primero", los cambios ya se ven al recargar con internet.
