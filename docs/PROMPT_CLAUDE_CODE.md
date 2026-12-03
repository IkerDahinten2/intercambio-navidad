# Prompt para Claude Code: Intercambio Navideño Familiar

Vas a construir una aplicación web sencilla para un intercambio de regalos navideño familiar. Está pensada para personas mayores y personas poco acostumbradas a la tecnología, así que la prioridad absoluta es que sea muy fácil de usar. Todo el texto de la interfaz debe estar en español.

Antes de escribir código:

1. Lee este documento completo.
2. Muéstrame el plan de trabajo: ramas, orden de los PR y estructura de carpetas.
3. Espera mi confirmación.

## 0. Repositorio y flujo de trabajo (Git)

- El repositorio ya existe: `IkerDahinten2/intercambio-navidad` (público). La rama `main` ya tiene README.md, .gitignore y la carpeta docs/ con este documento. Clónalo y trabaja desde ahí.
- `main` es la rama de producción. Solo recibe cambios mediante Pull Request. Nunca hagas commits directos a `main`.
- Cada tarea sale de `main` en su propia rama, con este formato:
  - `feature/<tema>` para funcionalidades nuevas
  - `fix/<tema>` para correcciones
  - `refactor/<tema>`, `test/<tema>`, `docs/<tema>` o `chore/<tema>` según corresponda
  - Ejemplos: `feature/dominio-sorteo`, `feature/animacion-bola-cristal`, `fix/revelar-sin-sorteo`
- Commits con Conventional Commits y descripción en español, en modo imperativo:
  - `feat(domain): agregar algoritmo de círculo aleatorio`
  - `fix(api): rechazar revelación si el sorteo está abierto`
  - Tipos permitidos: feat, fix, refactor, test, docs, chore, style
- Commits pequeños: un cambio lógico por commit. Cada commit debe dejar los tests en verde.
- Antes de abrir un PR:
  - Ejecuta los tests.
  - Revisa `git diff` y confirma que no hay secretos, nombres reales, fotos ni resultados de sorteo.
  - Sincroniza con `git pull --rebase origin main`.
- Pull Requests:
  - Deben ser pequeños y enfocados en una sola capa o funcionalidad.
  - El cuerpo debe incluir: Qué cambia, Por qué, Cómo probar y Capturas (si cambia la interfaz).
  - Si el trabajo está incompleto, ábrelo como borrador.
  - Se fusionan con squash merge y la rama se borra después.
- Nunca hagas `git push --force` a `main`. Para tus propias ramas usa `--force-with-lease`, y solo si es necesario.
- Orden sugerido de PR: primero `docs/` (arquitectura), luego `feature/dominio-sorteo`, `feature/repositorios`, `feature/servicios`, `feature/api`, `feature/frontend-participantes`, `feature/admin`, `feature/animacion-bola-cristal` y `chore/despliegue`.
- Etiqueta `v1.0.0` en `main` cuando la primera versión esté desplegada y probada.
- Nunca subas .env, claves, cadenas de conexión, fotos ni nombres reales.

## 1. Arquitectura en capas

Organiza el código en capas con una regla de dependencia estricta: cada capa solo puede importar de las capas inferiores.

```
Presentación (public/)  →  Entrada HTTP (api/)  →  Servicios (src/services/)
                                                     ↓                 ↓
                                             Dominio (src/domain/)   Repositorios (src/repositories/)
                                                                       ↓
                                                              Infraestructura (src/infrastructure/)
```

Responsabilidades:

- Presentación (public/): solo muestra la interfaz y captura eventos. No conoce MongoDB ni reglas de negocio. Se comunica con el backend únicamente mediante `public/js/api/client.js`.
- Entrada HTTP (api/): cada archivo es un handler de Vercel. Valida la forma de la petición, llama a un servicio y traduce el resultado o el error a un código HTTP. No contiene reglas de negocio.
- Servicios (src/services/): casos de uso y reglas de negocio. Ejemplos: quién puede revelar, cuándo se pueden editar deseos, qué pasa al abrir el sorteo. Reciben los repositorios como parámetros (inyección de dependencias), no los importan directamente, para poder probarlos con repositorios falsos en memoria.
- Dominio (src/domain/): lógica pura, sin entrada/salida y sin imports de MongoDB. Incluye el algoritmo de sorteo, validadores y errores tipados (ValidationError, NotFoundError, ConflictError).
- Repositorios (src/repositories/): la única capa que usa el driver de MongoDB. Expone funciones con nombres de negocio, por ejemplo `findParticipantById`, `saveAssignments`, `markRevealed`.
- Infraestructura (src/infrastructure/): conexión a MongoDB con caché entre invocaciones, lectura de configuración desde variables de entorno y el guard de administrador que compara `x-admin-key`.

Estructura de carpetas sugerida (puedes ajustarla si justificas el cambio en el PR de arquitectura):

```
api/
  participants.js
  me.js
  wishes.js
  reveal.js
  admin/
    participants.js
    participants/[id].js
    open.js
    assignments.js
    reset.js
src/
  domain/          draw.js, validators.js, errors.js
  services/        participantService.js, wishService.js, revealService.js, drawService.js, adminService.js
  repositories/    participantRepository.js, eventRepository.js, assignmentRepository.js
  infrastructure/  mongoClient.js, config.js, adminGuard.js
public/
  index.html
  admin.html
  css/styles.css
  js/api/client.js
  js/pages/        home.js, profile.js, reveal.js, admin.js
  js/components/   bola-cristal.js, tarjeta-participante.js
tests/
  domain/
  services/
docs/
  PROMPT_CLAUDE_CODE.md
  ARQUITECTURA.md
.env.example
.gitignore
README.md
package.json
vercel.json
```

Reglas adicionales:

- Módulos ES (`import`/`export`) en todo el proyecto.
- Dependencias de producción: solo `mongodb`. Para pruebas usa el módulo `node:test` integrado en Node.js.
- Documenta la arquitectura en `docs/ARQUITECTURA.md` con el diagrama de capas y la regla de dependencias.

## 2. Stack técnico

- Frontend: HTML, CSS y JavaScript puros. Sin frameworks ni proceso de build.
- Backend: funciones serverless de Node.js en `api/`, con el formato de Vercel.
- Base de datos: MongoDB Atlas, siempre mediante el backend. El frontend nunca se conecta directamente a Atlas.
- Hosting: Vercel. El archivo `vercel.json` debe publicar el sitio estático desde `public/` y mantener `api/` funcionando. Verifica ambos en un preview antes de pasar a producción.
- Variables de entorno: `MONGODB_URI` y `ADMIN_KEY`. Incluye `.env.example` sin valores reales. `.env` debe estar en `.gitignore`.
- Conexión: reutiliza el cliente de MongoDB entre invocaciones (caché a nivel de módulo), porque las funciones serverless no mantienen conexiones abiertas.

## 3. Modelo de datos

- `participants`: `{ _id, name (único, máximo 40 caracteres), photoBase64 (opcional, JPEG pequeño de unos 200px), wishes: [string] (máximo 20, cada uno de máximo 200 caracteres), createdAt }`
- `event`: un único documento `{ _id: "main", status: "abierto" | "sorteado", openedAt }`
- `assignments`: un documento por participante `{ giverId, receiverId, revealedAt: null | Date }`

## 4. Reglas de negocio

- Mientras el estado sea "abierto", el administrador agrega participantes y cada participante puede editar sus deseos.
- Al abrir el sorteo (solo desde el administrador):
  - Debe haber al menos 3 participantes.
  - El cambio de "abierto" a "sorteado" debe ser atómico (`findOneAndUpdate` con la condición `status: "abierto"`), para que un doble clic no genere dos sorteos.
  - Se genera UN SOLO círculo: baraja los participantes con Fisher-Yates usando `crypto.randomInt` y asigna `order[i] → order[(i + 1) % n]`. Así cada persona da exactamente un regalo y recibe exactamente uno, nadie se asigna a sí mismo y no hay parejas A↔B.
  - Guarda las asignaciones y bloquea la edición de deseos.
- Una vez sorteado, la asignación no se puede cambiar.
- El reinicio del sorteo existe solo para corregir errores: es exclusivo del administrador, pide doble confirmación, borra las asignaciones y regresa el estado a "abierto".
- Ningún endpoint público devuelve la tabla completa de asignaciones. El endpoint de revelación solo devuelve, a quien lo pide, la persona que le tocó.

## 5. Flujo del participante (public/index.html)

1. Inicio, "¿Quién eres?": lista grande con la foto y el nombre de cada participante. La persona toca su nombre.
2. Sesión: la elección se guarda en localStorage, para que la próxima vez entre directo. No hay contraseña, porque es un uso familiar.
3. Pantalla principal de la persona:
   - Tarjeta de perfil con foto, nombre y lista de deseos.
   - Sección para agregar y quitar deseos ("Quiero esto"). Si no escribe nada, se guarda automáticamente el texto: "Te agradeceré lo que sea que salga de tu corazón".
   - Un solo botón principal, según el estado:
     - Sorteo abierto pero no sorteado: "Esperando a que se abra el sorteo" (botón deshabilitado).
     - Sorteado y no revelado: botón grande "Sortear".
     - Ya revelado: botón grande "Ver quién me tocó".
   - Debajo, la lista de todas las personas con sus deseos, visible para todos.
4. Confirmación: al pulsar el botón principal aparece "¿Eres tú, [nombre]?" con los botones "Sí, de verdad soy yo" y "No, volver". El texto recuerda con cariño que no queremos arruinar el espíritu navideño. La confirmación aparece cada vez, también al volver a entrar.
5. Animación: tras confirmar, una bola de cristal navideña tipo globo de nieve (CSS o SVG). La bola se agita, cae nieve, se ilumina y aparece el nombre de la persona con su foto y su lista de deseos. Dura unos 5 segundos y tiene un botón visible "Saltar animación".
6. Primera revelación: el backend guarda `revealedAt`. Las veces siguientes muestran el mismo resultado con una animación más corta.
7. Movimiento reducido: si el sistema tiene activado `prefers-reduced-motion`, muestra el resultado sin animación.

## 6. Panel de administrador (public/admin.html)

- Pide la `ADMIN_KEY` y la envía en el header `x-admin-key`. El servidor la compara con la variable de entorno.
- Agregar, editar y eliminar participantes (nombre y foto). La foto se redimensiona en el navegador antes de guardarse.
- Botón "Abrir sorteo", con confirmación.
- Vista de todas las asignaciones (quién da a quién) y si cada persona ya reveló su resultado.
- Botón "Reiniciar sorteo", con doble confirmación.

## 7. API (api/)

Públicas:

- `GET /api/participants`: nombres, fotos, deseos y estado del evento. No incluye asignaciones.
- `GET /api/me?participantId=...`: indica si el sorteo ya está hecho y si la persona ya reveló.
- `PUT /api/wishes`: body `{ participantId, wishes }`. Solo funciona mientras el estado sea "abierto".
- `POST /api/reveal`: body `{ participantId }`. Si el estado no es "sorteado", responde con un error claro. Devuelve el receptor y marca `revealedAt` la primera vez.

Administración (todas validan `x-admin-key`):

- `POST /api/admin/participants`
- `PUT` y `DELETE /api/admin/participants/[id]`
- `POST /api/admin/open`
- `GET /api/admin/assignments`
- `POST /api/admin/reset`

Valida todas las entradas en el servidor: longitudes, tipos y existencia del participante. Los errores se devuelven en español, con mensajes entendibles.

## 8. Diseño y accesibilidad

- Tema navideño: rojo, verde y dorado, con un fondo nevado suave. Tipografía grande y legible.
- Texto mínimo de 20px. Botones de al menos 56px de alto. Alto contraste.
- Un solo botón principal por pantalla. Textos cortos y sin jerga técnica.
- Diseño móvil primero, pero funcional también en computadora.
- Mensajes de carga y de error visibles. Nunca una pantalla en blanco.

## 9. Pruebas

- Pruebas de dominio para el algoritmo de sorteo: forma un solo círculo, nadie se asigna a sí mismo, no hay parejas A↔B, y funciona para n desde 3 hasta 20.
- Pruebas de servicios con repositorios falsos en memoria: revelar antes de sortear falla, revelar dos veces devuelve el mismo receptor, editar deseos después de sortear falla, y el reinicio solo lo puede hacer el administrador.
- Cada PR debe incluir las pruebas de lo que cambia.

## 10. Entregables

1. Código completo, en los PR descritos en la sección 0.
2. `README.md` con los pasos para:
   - Crear el cluster en MongoDB Atlas y un usuario de base de datos con permisos solo sobre su base de datos.
   - Permitir el acceso de red en Atlas. Vercel usa IP dinámicas, por eso puede requerirse `0.0.0.0/0`. Explica este compromiso y recomienda una contraseña fuerte.
   - Configurar `MONGODB_URI` y `ADMIN_KEY` en Vercel.
   - Cargar participantes desde `admin.html`.
   - Abrir el sorteo y reiniciarlo si hace falta.
3. `docs/ARQUITECTURA.md`, descrito en la sección 1.
4. Antes de dar el trabajo por terminado, busca en el repositorio secretos, nombres de personas, fotos y resultados, y confirma que `.env` esté ignorado por git.

No hagas push a `main` ni fusiones PR sin que yo lo pida.
