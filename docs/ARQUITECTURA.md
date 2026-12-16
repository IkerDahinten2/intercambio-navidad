# Arquitectura

Aplicación web para un intercambio de regalos familiar. Frontend estático en `public/`, funciones serverless de Vercel en `api/` y MongoDB Atlas como base de datos, a la que solo accede el backend.

## Capas

```
Presentación (public/)
        │  fetch() solo desde public/js/api/client.js
        ▼
Entrada HTTP (api/)
        │
        ▼
Servicios (src/services/) ──────────────┐
        │                               │ (recibidos por parámetro)
        ▼                               ▼
Dominio (src/domain/)          Repositorios (src/repositories/)
                                        │
                                        ▼
                               Infraestructura (src/infrastructure/)
```

### Regla de dependencias

Cada capa importa solo de las capas que están debajo de ella. Nunca al revés.

| Capa | Puede importar | No puede importar |
|------|----------------|-------------------|
| `public/` | nada del backend; solo llama a `/api/*` por HTTP | `src/`, `api/`, `mongodb` |
| `api/` | `src/services/`, `src/repositories/` (para armar el servicio), `src/infrastructure/`, `src/domain/errors.js`, `api/_lib/` | lógica de negocio propia |
| `src/services/` | `src/domain/` | `mongodb`, `src/repositories/`, `src/infrastructure/` |
| `src/domain/` | `node:crypto` y nada más | cualquier E/S, `mongodb` |
| `src/repositories/` | `mongodb`, `src/infrastructure/` | `src/services/` |
| `src/infrastructure/` | `mongodb`, `process.env` | capas superiores |

Los servicios **no importan** los repositorios: los reciben como parámetro (inyección de dependencias). En producción, el handler de `api/` arma el servicio con los repositorios reales de MongoDB; en las pruebas se le pasan repositorios falsos en memoria (`tests/fakes/`).

```js
// api/reveal.js (esquema)
const service = createRevealService({ participants, events, assignments });
const receiver = await service.reveal(participantId);
```

### Responsabilidades

- **Presentación (`public/`)**: muestra la interfaz y captura eventos. No conoce MongoDB ni reglas de negocio. Todo el acceso al backend pasa por `public/js/api/client.js`.
- **Entrada HTTP (`api/`)**: un archivo por endpoint, con el formato de Vercel. Revisa la forma de la petición (método, JSON, tipos básicos), llama a un servicio y traduce el resultado o el error a un código HTTP.
- **Servicios (`src/services/`)**: casos de uso y reglas de negocio: quién puede revelar, cuándo se editan deseos, qué pasa al abrir o reiniciar el sorteo.
- **Dominio (`src/domain/`)**: lógica pura. Algoritmo de sorteo, validadores y errores tipados.
- **Repositorios (`src/repositories/`)**: la única capa que usa el driver de MongoDB. Funciones con nombres de negocio (`findParticipantById`, `saveAssignments`, `markRevealed`…).
- **Infraestructura (`src/infrastructure/`)**: conexión a MongoDB con caché entre invocaciones, configuración desde variables de entorno y guard de administrador (`x-admin-key`).

## Estructura de carpetas

```
api/
  _lib/http.js            ← ver «Cambios a la estructura sugerida»
  participants.js         GET   público
  me.js                   GET   público
  wishes.js               PUT   público
  wish-images.js          GET, POST, DELETE   público
  reveal.js               POST  público
  admin/
    participants.js       POST
    participants/[id].js  PUT, DELETE
    open.js               POST
    assignments.js        GET
    reset.js              POST
src/
  domain/          draw.js, validators.js, errors.js, wishes.js
  services/        participantService.js, wishService.js, revealService.js, drawService.js, adminService.js
  repositories/    participantRepository.js, eventRepository.js, assignmentRepository.js, wishImageRepository.js
  infrastructure/  mongoClient.js, config.js, adminGuard.js
public/
  index.html, admin.html
  css/styles.css
  js/api/client.js
  js/pages/        home.js, profile.js, reveal.js, admin.js
  js/components/   bola-cristal.js, tarjeta-participante.js, dialogo.js, visor-imagen.js
tests/
  domain/
  services/
  infrastructure/  ← ver «Cambios a la estructura sugerida»
  fakes/           ← ver «Cambios a la estructura sugerida»
docs/
  PROMPT_CLAUDE_CODE.md
  ARQUITECTURA.md
.env.example, .gitignore, README.md, package.json, vercel.json
```

### Cambios a la estructura sugerida

1. **`api/_lib/http.js`**: lectura del body JSON, respuesta JSON y traducción de errores tipados a códigos HTTP (`ValidationError` → 400, `NotFoundError` → 404, `ConflictError` → 409, falta de clave → 401, otro → 500 con mensaje genérico). Vercel no publica como función los archivos que empiezan con `_`, así que vive junto a los handlers sin crear un endpoint. Evita repetir lo mismo en los 9 handlers y no mezcla HTTP con la infraestructura.
2. **`tests/fakes/`**: repositorios en memoria con la misma interfaz que los de MongoDB, reutilizados por todas las pruebas de servicios.
3. **`tests/infrastructure/`**: prueba del guard de administrador (rechaza sin clave o con clave incorrecta).
4. **`public/js/app.js`**: punto de entrada de `index.html`; decide qué pantalla mostrar y conecta las páginas con `client.js`. Las páginas solo dibujan y avisan eventos.
5. **`public/js/lib/dom.js`**: crea elementos sin `innerHTML` (todo texto del servidor va con `textContent`) y cambia de pantalla moviendo el foco al título.

## Decisiones

- **Sorteo en un solo círculo.** Fisher-Yates con `crypto.randomInt` y `order[i] → order[(i + 1) % n]`. Con n ≥ 3 nadie se asigna a sí mismo y no hay parejas A↔B.
- **Apertura atómica.** `findOneAndUpdate({ _id: "main", status: "abierto" }, { $set: { status: "sorteado" } })`. Si no hay documento que coincida, otro clic ya abrió el sorteo y se responde 409. Después se insertan las asignaciones; si la inserción falla, se borran las parciales y el estado vuelve a `abierto`, para no dejar un sorteo a medias.
- **Deseos editables siempre.** Por decisión del proyecto (cambio respecto al documento original), cada persona puede agregar, editar y quitar deseos en cualquier momento, también con el estado `sorteado`. Quien revela ve siempre la lista actual. Editar deseos nunca toca el evento ni las asignaciones.
- **Deseos con id y fotos.** Cada deseo se guarda como `{ id, text, images: [{ id, thumb }] }`. Los deseos guardados antes como texto se leen con un id fijo por posición (`legacy0`, `legacy1`…) y solo se reescriben cuando la persona vuelve a guardar su lista: no hay migración. Al reemplazar la lista, los deseos que llegan con su `id` conservan sus fotos y los que desaparecen se borran con ellas. El deseo por defecto no lleva fotos.
- **Fotos de deseos en dos tamaños.** El navegador prepara una miniatura cuadrada de 112 px (≈ 6 KB, máx. 30 000 caracteres) y una versión grande de hasta 1000 px de lado (máx. 320 000 caracteres), ambas JPEG. La miniatura va dentro del participante; la grande vive en la colección `wishImages` y se pide solo al ampliarla (`GET /api/wish-images`, con caché del navegador porque una foto nunca cambia). Así la lista pública sigue siendo ligera y ningún documento se acerca al límite de 16 MB. Máximo 3 fotos por deseo.
- **Moderación.** El panel usa los mismos endpoints públicos para quitar deseos y fotos de cualquier persona; no hacen falta rutas de administración nuevas.
- **Participantes fijos tras el sorteo.** Agregar, editar o eliminar participantes solo se permite con el estado `abierto`; cambiarlos después rompería el círculo.
- **Índices únicos**: `participants.name` y `assignments.giverId`. Los crea el repositorio la primera vez que se conecta.
- **Privacidad de resultados.** Ningún endpoint público devuelve las asignaciones. `POST /api/reveal` responde solo con el receptor de quien lo pide.
- **Clave de administrador** comparada con `crypto.timingSafeEqual`.
- **Conexión en caché.** `mongoClient.js` guarda la promesa del cliente a nivel de módulo para reutilizarla entre invocaciones de la misma instancia.
- **Límite de funciones.** Son 10 funciones, dentro del límite de 12 del plan Hobby de Vercel.

## Composición y servidor local

- `api/_lib/services.js` es el único punto de `api/` que conoce los repositorios y la conexión: arma los servicios con los repositorios de MongoDB y los guarda en caché.
- `useRepositories()` permite cambiar los repositorios por los de memoria. Solo lo usan las pruebas de `tests/api/` y `scripts/dev-server.js`.
- `npm run dev` levanta `scripts/dev-server.js`: sirve `public/` y ejecuta los handlers de `api/` con la misma forma de `req`/`res` que Vercel. Sin `MONGODB_URI` guarda en memoria; sin `ADMIN_KEY` genera una clave temporal y la muestra en la consola. Ese servidor no forma parte del despliegue.

## Pruebas

`npm test` ejecuta `node --test` sobre `tests/`. Dominio y servicios se prueban sin red ni base de datos.
