# Intercambio navideño

Aplicación web sencilla para un intercambio de regalos familiar, pensada para personas mayores o poco acostumbradas a la tecnología. Cada persona elige su nombre, escribe lo que le gustaría recibir y, cuando quien organiza abre el sorteo, descubre a quién le toca regalar dentro de una bola de cristal con nieve.

- **Frontend**: HTML, CSS y JavaScript puros, sin build (`public/`).
- **Backend**: funciones serverless de Vercel (`api/`), Node.js 22 o superior.
- **Base de datos**: MongoDB Atlas. Solo el backend se conecta a ella.
- **Arquitectura**: capas con regla de dependencias estricta. Ver [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

## Probar en tu computadora

```bash
npm install
npm test          # pruebas de dominio, servicios, infraestructura y API
npm run dev       # http://localhost:3000  ·  panel: http://localhost:3000/admin
```

Si no existe `.env`, el servidor local guarda todo **en memoria** (se borra al cerrarlo) y muestra en la consola una **clave temporal** para el panel. Para usar tu base de Atlas en local, copia `.env.example` como `.env` y llena los valores. `.env` está en `.gitignore` y nunca se sube.

## Publicar

### 1. Crear la base de datos en MongoDB Atlas

1. Entra a [cloud.mongodb.com](https://cloud.mongodb.com) y crea un proyecto.
2. Crea un **cluster** (el plan gratuito M0 alcanza de sobra para una familia).
3. En **Database Access → Add New Database User**:
   - Método: contraseña. Usa **Autogenerate Secure Password** y guárdala en tu gestor de contraseñas.
   - En **Database User Privileges** elige **Specific Privileges** y agrega el rol `readWrite` **solo** sobre la base `intercambio-navidad`. No le des `atlasAdmin` ni acceso a otras bases.
4. En **Connect → Drivers** copia la cadena de conexión y agrégale el nombre de la base antes del `?`:

   ```
   mongodb+srv://<usuario>:<contraseña>@<tu-cluster>.mongodb.net/intercambio-navidad?retryWrites=true&w=majority
   ```

   Si la contraseña tiene símbolos como `@`, `:` o `/`, codifícalos (por ejemplo `@` → `%40`).

La aplicación crea sola las colecciones (`participants`, `event`, `assignments`) y sus índices únicos la primera vez.

### 2. Permitir el acceso de red

Atlas solo acepta conexiones de las IP que autorices. Vercel usa **IP dinámicas** que cambian en cada despliegue, así que normalmente hay que agregar `0.0.0.0/0` (cualquier IP) en **Network Access → Add IP Address → Allow access from anywhere**.

**El compromiso:** con `0.0.0.0/0` la base de datos queda alcanzable desde internet, y lo único que la protege es el usuario y la contraseña. Por eso:

- usa una contraseña larga y generada (20 caracteres o más),
- limita el usuario a `readWrite` sobre `intercambio-navidad` (paso 1.3),
- no reutilices ese usuario en otros proyectos,
- si la cadena de conexión se filtra, cambia la contraseña en Atlas y actualiza `MONGODB_URI` en Vercel.

Si tu plan de Vercel ofrece IP fijas (Secure Compute), puedes autorizar solo esas en lugar de `0.0.0.0/0`.

### 3. Configurar Vercel

1. En [vercel.com](https://vercel.com) importa el repositorio `IkerDahinten2/intercambio-navidad`. No hace falta cambiar nada en *Build & Output*: `vercel.json` ya indica que no hay build y que el sitio sale de `public/`.
2. En **Settings → Environment Variables** agrega, para *Production* y *Preview*:

   | Variable | Valor |
   |---|---|
   | `MONGODB_URI` | La cadena de conexión del paso 1.4 |
   | `ADMIN_KEY` | Una frase larga que solo sepa quien organiza (por ejemplo, cuatro palabras al azar) |

3. Despliega. Primero revisa el **Preview**: abre `/` y `/admin`, entra con la clave y agrega una persona de prueba. Si algo falla, revisa **Deployments → Functions → Logs**: los errores de configuración dicen qué variable falta, sin mostrar su valor.
4. Cuando el preview funcione, promuévelo a producción.

`vercel.json` también agrega cabeceras de seguridad (CSP, `X-Frame-Options`, `nosniff`). `npm run dev` aplica las mismas en local.

### 4. Cargar a la familia

1. Abre `https://<tu-sitio>/admin` y escribe la `ADMIN_KEY`.
2. En **Agregar persona** escribe el nombre (máximo 40 letras) y, si quieres, elige una foto. La foto se recorta y achica en el navegador (200×200 px) antes de enviarse.
3. Repite con cada persona. Puedes **Editar** o **Eliminar** mientras el sorteo no se haya abierto.
4. Comparte la dirección principal (`https://<tu-sitio>/`) con la familia. Cada quien toca su nombre y escribe sus deseos. Si no escribe nada, se guarda «Te agradeceré lo que sea que salga de tu corazón». A cada deseo se le pueden agregar hasta 3 fotos con **📷 Agregar foto**; en la lista se ven como miniaturas y al tocarlas se abren en grande.

### 5. Abrir el sorteo

1. Cuando todos hayan escrito sus deseos, entra al panel y pulsa **Abrir sorteo** (se necesitan al menos 3 personas). Confirma.
2. Se arma un solo círculo: cada persona regala a una y recibe de otra, nadie se toca a sí misma y no hay parejas que se regalen mutuamente.
3. Desde ese momento ya no se pueden cambiar participantes. Cada persona puede **seguir agregando, editando y quitando deseos y sus fotos**: quien le regala ve siempre la lista más reciente. En el panel verás quién regala a quién y quién ya vio su resultado, y en **Ver deseos** puedes quitar cualquier deseo o foto que no deba estar.
4. Cada persona entra, pulsa **Sortear**, confirma que es ella y ve su resultado en la bola de cristal. Puede volver a verlo cuando quiera con **Ver quién me tocó**.

### 6. Reiniciar si hubo un error

Si te equivocaste (faltaba alguien, un nombre repetido…), en el panel pulsa **Reiniciar sorteo**. Pide dos confirmaciones; en la segunda hay que escribir `REINICIAR`. Se borran todas las asignaciones, también las que ya se vieron, y la lista vuelve a quedar abierta para corregir y sortear de nuevo. Avisa a la familia, porque los resultados anteriores dejan de valer.

## API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/participants` | Personas, fotos, deseos y estado. Nunca incluye asignaciones |
| GET | `/api/me?participantId=…` | Si el sorteo está hecho y si la persona ya vio su resultado |
| PUT | `/api/wishes` | `{ participantId, wishes: [{ id?, text }] }`. Agregar, editar y quitar en cualquier momento; los deseos con `id` conservan sus fotos |
| GET | `/api/wish-images?id=…` | Foto de un deseo en tamaño grande |
| POST | `/api/wish-images` | `{ participantId, wishId, image, thumb }`. Hasta 3 fotos JPEG por deseo |
| DELETE | `/api/wish-images?participantId=…&imageId=…` | Quitar una foto |
| POST | `/api/reveal` | `{ participantId }`. Devuelve solo a quién le regala quien pregunta |
| POST | `/api/admin/participants` | `{ name, photoBase64? }` |
| PUT / DELETE | `/api/admin/participants/:id` | Editar o eliminar |
| POST | `/api/admin/open` | Abrir el sorteo (atómico) |
| GET | `/api/admin/assignments` | Quién regala a quién y si ya lo vio |
| POST | `/api/admin/reset` | `{ confirmation: "REINICIAR" }` |

Las rutas de `/api/admin/*` exigen el header `x-admin-key`. Los errores responden `{ "error": { "message": "…", "field"?: "…" } }` con mensajes en español.

## Privacidad

No subas al repositorio `.env`, claves, cadenas de conexión, fotos ni nombres reales. Los datos de la familia viven solo en tu base de Atlas.
