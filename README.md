# 📸 Fotaza2 — Comunidad de Fotografía

Aplicación web desarrollada para **Programación Web II (ULP)** que permite a una comunidad de fotógrafos compartir, descubrir, valorar, coleccionar y comercializar fotografías en línea.

- **Web en producción (Vercel):** [https://fotaza2.vercel.app/](https://fotaza2.vercel.app/)
- **Repositorio:** [https://github.com/Federico-Galan/fotaza2](https://github.com/Federico-Galan/fotaza2)

---

## 🎯 Funcionalidades Principales

- **Autenticación y Sesiones:** Registro, login y logout con contraseñas encriptadas (`bcrypt`) y sesiones persistentes en PostgreSQL (`express-session` + `connect-pg-simple`).
- **Publicaciones e Imágenes:** Subida de hasta **10 imágenes** por publicación (`jpeg`, `jpg`, `png`, `gif`, `webp`, máx. 5 MB), optimización automática con `Sharp` (`1920x1080`) y aplicación de **marca de agua SVG** personalizada en imágenes con licencia `copyright`.
- **Home con Preferencia y Balance:** Carrusel de las 3 publicaciones más recientes + grilla de 8 imágenes (hasta 5 cupos preferentes para `⭐ Top valorada` con `>= 3` votos y promedio `>= 3.5`, completando el balance con publicaciones recientes).
- **Galería y Buscador Combinable:** Búsqueda por título/descripción, filtro por etiqueta y ordenamiento (`reciente`, `antiguo`, `valoracion`) con **paginación de 8 ítems en SQL** e índices B-Tree en PostgreSQL.
- **Interacción Social:** Valoraciones de 1 a 5 estrellas (1 voto por usuario, bloqueo de autovoto), comentarios con cierre por parte del autor, seguimiento entre usuarios (`/users`, `/following`) y notificaciones con detalle (`/notifications`).
- **Colecciones y Favoritos Privados:** Botón rápido de Favoritos y creación de colecciones personales (`/collections`), visibles únicamente para su propietario (`403` para terceros) y sin duplicados.
- **Moderación y Denuncias:**
  - Denuncia de publicaciones con motivo y descripción obligatorios; una publicación denunciada **no puede ser modificada** por el autor.
  - Al superar **3 denuncias de diferentes usuarios (`> 3`)**, pasa a `/admin/reports` para que un `validador` o `admin` la dé de baja o desestime.
  - Al acumular **3 publicaciones bajadas**, la cuenta del usuario se inactiva automáticamente y se cierran sus sesiones activas.
  - Denuncia de comentarios con bandeja organizada para el autor en `/my-reported-comments`.
- **Sistema "Me interesa":** Solicitudes de interés sobre imágenes con `copyright`, contacto vía email y subida/descarga segura de la versión sin marca de agua.

---

## 🚀 Tecnologías Utilizadas

| Tecnología | Versión | Uso |
|---|---|---|
| Node.js | 18+ | Entorno de ejecución backend |
| Express | `^5.2.1` | Framework web y APIs |
| PostgreSQL | 14+ | Base de datos relacional y store de sesiones |
| Sequelize | `^6.37.8` | ORM y definición de modelos/asociaciones |
| Pug | `^3.0.4` | Motor de plantillas SSR (Server-Side Rendering) |
| Bootstrap | 5.x | Estilos y componentes UI |
| Multer | `^2.1.1` | Carga de archivos `multipart/form-data` |
| Sharp | `^0.34.5` | Redimensionado, compresión JPEG y marca de agua SVG |
| Bcrypt | `^6.0.0` | Hashing de contraseñas |
| Express Session + Connect PG Simple | `^1.19.0` / `^10.0.0` | Manejo de sesiones persistentes en PostgreSQL |
| `@supabase/supabase-js` | `^2.108.1` | Almacenamiento de imágenes en la nube (rama `prod`) |

---

## 💻 Cómo Iniciar el Proyecto por Primera Vez en Local

### 1. Requisitos previos
- **Node.js 18 o superior** (incluye `npm`)
- **PostgreSQL 14 o superior** corriendo en local (o una base de datos PostgreSQL en la nube)
- **Git**

### 2. Clonar el repositorio e instalar dependencias
```bash
git clone https://github.com/Federico-Galan/fotaza2.git
cd fotaza2
npm install
```

### 3. Crear la base de datos en PostgreSQL (solo la primera vez)
Si vas a correr contra un PostgreSQL local, crea una base de datos vacía desde `psql` o pgAdmin/DBeaver:
```sql
CREATE DATABASE fotaza2;
```

### 4. Configurar variables de entorno (`.env`)
Crea un archivo `.env` en la raíz del proyecto (`fotaza2/.env`).

**Opción A — Configuración local (PostgreSQL en tu PC):**
```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=cambia_este_secreto_por_uno_seguro

DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=tu_password_postgres
DB_NAME=fotaza2
DB_SSL=false
```

**Opción B — Si estás probando la rama `prod` conectada a BD remota y Supabase Storage:**
```env
PORT=3000
NODE_ENV=development
SESSION_SECRET=cambia_este_secreto_por_uno_seguro

DATABASE_URL=postgresql://usuario:password@host:5432/nombre_bd

SUPABASE_URL=https://tu-proyecto.supabase.co
SUPABASE_SERVICE_ROLE_KEY=tu_service_role_key
SUPABASE_STORAGE_BUCKET=tu_bucket
```
> **Nota:** En la rama `prod` (desplegada en Vercel), si `DATABASE_URL` está definida se usa esa conexión con SSL; si no, utiliza automáticamente `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` y `DB_NAME`. Para subir o eliminar imágenes en `prod`, es obligatorio configurar las 3 variables `SUPABASE_*` (en la rama `master`, las imágenes se guardan localmente en `public/uploads/`).

### 5. Inicializar tablas e índices en la base de datos (solo la primera vez)
> ⚠️ **Advertencia:** `npm run db:init` ejecuta `sequelize.sync({ force: true })`, lo que **recrea todas las tablas desde cero** y borra datos previos. Úsalo únicamente en la instalación inicial o si quieres reiniciar la BD.

```bash
npm run db:init
npm run db:indexes
```
- `npm run db:init` crea todas las tablas en PostgreSQL y carga etiquetas iniciales (`naturaleza`, `paisaje`, `retrato`, `urbano`, `deportes`).
- `npm run db:indexes` crea los **8 índices B-Tree** (`CREATE INDEX IF NOT EXISTS`) para optimizar galería, usuarios, comentarios, notificaciones, denuncias y colecciones.

### 6. Iniciar el servidor
```bash
npm start
```
*(O `npm run dev` para reiniciar automáticamente ante cambios en los archivos).*

Una vez iniciado, abre en tu navegador:
👉 **[http://localhost:3000](http://localhost:3000)**

> La tabla `session` en PostgreSQL se crea automáticamente al iniciar la aplicación gracias a `createTableIfMissing: true` en `src/middleware/session.js`.

---

## 👥 Usuarios de Prueba

| Rol | Email | Contraseña | Permisos |
|---|---|---|---|
| **Admin** | `admin@gmail.com` | `123456` | Acceso total y panel de validación |
| **Validador** | `validador@gmail.com` | `123456` | Panel de denuncias (`/admin/reports`) |
| **Usuario** | `usuario@pruebas.com` | `123456` | Publicar, comentar, valorar, colecciones, seguir |
| **Usuario** | `prueba2@gmail.com` | `123456` | Publicar, comentar, valorar, colecciones, seguir |

*(También puedes registrar cuentas nuevas desde `http://localhost:3000/register`).*

---

## 🔗 Documentación de Endpoints

### Autenticación (`src/routes/auth.js`)
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/login` | Invitado | Muestra formulario de inicio de sesión |
| `POST` | `/login` | Invitado | Valida credenciales (`bcrypt`), verifica `activo` e inicia sesión |
| `GET` | `/register` | Invitado | Muestra formulario de registro |
| `POST` | `/register` | Invitado | Crea cuenta (`rol: 'usuario'`) e inicia sesión |
| `GET` | `/logout` | Autenticado | Destruye la sesión en PostgreSQL y redirige a `/` |

### Home y Galería (`src/routes/home.js`, `src/routes/galerry.js`)
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/` | Público | Home con carrusel reciente, estadísticas y grilla balanceada (8 ítems) |
| `GET` | `/gallery` | Público | Buscador combinable (`search`, `etiqueta`, `orden`) paginado de a 8 |
| `GET` | `/gallery/image/:id` | Público | Redirige al detalle de la publicación de la imagen |

### Publicaciones (`src/routes/posts.js`)
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/posts/create` | Autenticado | Formulario de nueva publicación |
| `POST` | `/posts/create` | Autenticado | Crea publicación y sube hasta 10 imágenes (Sharp + marca de agua) |
| `GET` | `/posts/:id` | Público | Ver publicación, carrusel, valoraciones, comentarios y acciones |
| `GET` | `/my-posts` | Autenticado | Lista publicaciones propias paginadas de a 8 |
| `GET` | `/posts/:id/edit` | Autor | Formulario de edición (bloqueado si recibió denuncias) |
| `POST` | `/posts/:id/update` | Autor | Actualiza título, descripción, etiquetas y estado de comentarios |
| `POST` | `/posts/:id/add-images` | Autor | Agrega imágenes respetando tope de 10 y bloqueo por denuncias |
| `DELETE` | `/posts/:id/delete` | Autor / Admin | Elimina publicación, dependencias en transacción y archivos |
| `DELETE` | `/posts/image/:imageId/delete` | Autor / Admin | Elimina una imagen individual (impide dejar 0 imágenes) |

### Comentarios y Valoraciones (`src/routes/comments.js`, `src/routes/ratings.js`)
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` | `/api/comments/:imagenId` | Público | Lista comentarios activos de una imagen (JSON) |
| `POST` | `/api/comments/:imagenId` | Autenticado | Crea comentario (si `comentarios_abiertos` es `true`) y notifica |
| `DELETE` | `/api/comments/:comentarioId` | Autor / Dueño / Admin | Elimina comentario y sus denuncias |
| `POST` | `/api/comments/:comentarioId/report` | Autenticado | Denuncia comentario ajeno y notifica al dueño del post |
| `GET` | `/my-reported-comments` | Autenticado | Vista organizada de comentarios denunciados en posts propios |
| `POST` | `/api/comments/:comentarioId/dismiss-reports` | Dueño / Admin | Desestima denuncias de un comentario |
| `POST` | `/api/posts/:publicacionId/toggle-comments` | Dueño / Admin | Abre o cierra comentarios en la publicación |
| `GET` | `/api/ratings/:imagenId` | Público | Devuelve promedio, total de votos y voto del usuario actual |
| `POST` | `/api/ratings/:imagenId` | Autenticado | Crea o actualiza puntuación (1–5, bloquea al autor) |

### Denuncias y Moderación (`src/routes/reports.js`)
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `POST` | `/api/reports/image/:imagenId` | Autenticado | Registra denuncia (`motivo` + `descripcion`) |
| `GET` | `/admin/reports` | Validador / Admin | Lista publicaciones activas con `> 3` denunciantes distintos |
| `POST` | `/admin/reports/:publicacionId/approve` | Validador / Admin | Da de baja el post; con 3 bajadas inactiva cuenta y cierra sesiones |
| `POST` | `/admin/reports/:publicacionId/reject` | Validador / Admin | Desestima denuncias pendientes de la publicación |

### Colecciones, Intereses, Usuarios y Notificaciones
| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| `GET` / `POST` | `/collections` | Autenticado | Lista o crea colecciones personales privadas |
| `GET` / `DELETE` | `/collections/:id` | Propietario | Ver (paginado de a 8) o eliminar colección propia |
| `POST` | `/api/collections/add-post` | Autenticado | Guarda publicación en colección (bloquea duplicados) |
| `DELETE` | `/api/collections/:id/posts/:postId` | Propietario | Quita publicación de una colección |
| `POST` | `/api/favorites/:postId/toggle` | Autenticado | Alterna guardado rápido en colección `"Favoritos"` |
| `POST` | `/api/interests/:imagenId` | Autenticado | Envía solicitud *"Me interesa"* en imagen con `copyright` |
| `GET` | `/my-interests` / `/my-sent-interests` | Autenticado | Solicitudes recibidas y enviadas |
| `POST` | `/interests/:id/upload` | Autor | Sube versión sin marca de agua |
| `GET` | `/interests/:id/download` | Autor / Interesado | Descarga versión sin marca de agua |
| `GET` | `/users`, `/users/:id`, `/following` | Público / Auth | Listado paginado (8), perfil y feed de seguidos |
| `POST` | `/users/:id/follow` / `/unfollow` | Autenticado | Seguir o dejar de seguir a otro usuario |
| `GET` / `POST` | `/profile/edit` | Autenticado | Editar nombre, biografía y avatar |
| `GET` | `/notifications`, `/api/notifications/unread-count` | Autenticado | Lista notificaciones enriquecidas y contador cada 30s |
| `POST` | `/notifications/:id/read` / `/read-all` | Autenticado | Marca una o todas las notificaciones como leídas |
