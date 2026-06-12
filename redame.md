# 📸 Fotaza2 - Comunidad de Fotografía

## 📋 Descripción del Proyecto

Fotaza2 es una aplicación web para compartir, descubrir y comercializar fotografías. Permite a los usuarios publicar imágenes con licencias (copyright o libres), valorar contenido, comentar, seguir a otros usuarios, y gestionar solicitudes de interés para imágenes con copyright.

### 🎯 Objetivo
Crear una comunidad de fotógrafos donde puedan compartir su trabajo, recibir feedback y potencialmente comercializar sus imágenes a través del sistema "Me interesa".

---

## 🚀 Tecnologías Utilizadas

| Tecnología | Versión | Uso |
|------------|---------|-----|
| Node.js | 18+ | Backend |
| Express | 5.x | Framework web |
| PostgreSQL | 14+ | Base de datos |
| Sequelize | 6.x | ORM |
| Pug | 3.x | Motor de plantillas |
| Multer | 2.x | Subida de archivos |
| Sharp | 0.34.x | Procesamiento de imágenes |
| Bcrypt | 6.x | Encriptación de contraseñas |
| Express Session | 1.x | Manejo de sesiones |
| Connect PG Simple | 10.x | Almacenamiento de sesiones en PostgreSQL |

---

## 👥 Usuarios
### admin
Usuario: admin@gmail.com
Contraseña: 123456
### validador
Usuario: validador@gmail.com
Contraseña: 123456
### usuario normal
Usuario: usuario@pruebas.com
Contraseña: 123456

Usuario: prueba2@gmail.com
Contraseña: 123456

---

## Link web
### [Link de la web en vercel](https://fotaza2.vercel.app/)



## 📦 Instalación y Configuración

### Requisitos previos
- Node.js 18 o superior
- PostgreSQL 14 o superior
- Git

## 📋 Problemas Conocidos y Soluciones  

### Problema 1: Emojis en Pug
- Error: unexpected text "💚"
- Solución: Usar sintaxis con pipe | 💚 Texto en lugar de texto directo.

### Problema 2: Aliases en Sequelize
- Error: Usuarix is associated to Interesado using an alias
- Solución: Usar consultas SQL directas con sequelize.query() para relaciones complejas.

### Problema 3: Valoración sin autenticación
- Error: JSON.parse: unexpected character
- Solución: Verificar autenticación antes de enviar peticiones y manejar errores 401.
### Problema 4: Problemas al subir el servidor
- me faltaban muchas variables y 500 errores aparecieron 
- Solución : 6 horas preguntandole a la IA y a compañeros, entre todos pudimos solucionarlo 

### ✨ Mejoras Futuras

- Sistema de colecciones / favoritos

- Motor de búsqueda avanzado (por valoración, fecha, múltiples etiquetas)

- Hacer unos fix con el sistema de valoracion

- Modo oscuro

- Subida de imágenes por URL

- Sistema de reportes estadísticos para admin

- Automatizar estados de publicaciones para que este al recibir las 3 denuncias no se vea en galeria

### Pasos para instalar y ejecutar

```bash
# 1. Clonar el repositorio
git clone https://github.com/Federico-Galan/fotaza2

# 2. Instalar dependencias
npm install

# 3. Configurar variables de entorno
cp .env.example .env
# Editar .env con tus credenciales de base de datos

# 4. Inicializar base de datos
npm run db:init

# 5. Iniciar servidor
npm start


