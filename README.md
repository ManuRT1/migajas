# Josh y los Panes — PWA compañera

PWA oficial del juego de plataformas 2D **Josh y los Panes** (desarrollado en Unity),
ambientado en Morelia, Michoacán. Aquí se consultan el ranking global y el progreso
de los jugadores.

## Vistas

| Ruta | Contenido |
|---|---|
| `#inicio` | Portada con lema, botones y datos rápidos del juego |
| `#juego` | Historia de Josh, los 2 mundos (Ciudad Industrial y Centro de Morelia), enemigos (perro, cuervo, jefe final) y cómo se juega |
| `#ranking` | Podio top 3 + lista global de puntajes |
| `#progreso` | Panes, vidas y puntos del jugador actual |
| `#acerca` | Sobre el proyecto, tecnologías e identidad de marca |

## Espacios reservados para logos

Todavía no hay arte oficial, así que cada lugar donde irá un logo muestra un
**marco punteado vacío** con el texto "Logo por definir". La lista completa:

- `#inicio`: logo principal del juego (grande).
- `#juego`: logo de cada mundo (2), logo del jefe final, logo de cada enemigo (3).
- Header: mini logotipo junto al nombre de la marca.
- `#acerca`: logo horizontal de la marca e ícono de la app.

Cuando tengas las imágenes, reemplaza cada `<figure class="slot ...">` en `app.js`
por `<img src="..." alt="...">` con la misma clase de tamaño.

## Estructura

- `index.html` — esqueleto (header, nav, footer) y registro del SW.
- `app.js` — router hash + vistas + datos. `DATA` es el punto de conexión con Firebase.
- `styles.css` — paleta panadería y estilos.
- `manifest.json` + `icons/` — instalación como app.
- `service-worker.js` — precache del App Shell (versión de caché: `v2`).
- `offline.html` — página de respaldo sin conexión.

## Probar en local

```bash
python3 -m http.server 8000
# abrir http://localhost:8000
```

## Pendiente (Firebase)

1. Login compartido con la app Android y el juego (Firebase Auth).
2. Reemplazar `DATA.ranking` por consulta a Firestore (colección `jugadores`).
3. Reemplazar `DATA.progreso` por el documento del usuario autenticado (`scores`).
