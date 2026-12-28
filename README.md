# Ars Quaerendi · v1.0

Sitio público de asesoría de tesis y panel privado de proyectos y servicios.

| Componente | Función |
| --- | --- |
| GitHub | Código y copia pública en GitHub Pages |
| Render | Sitio completo, API y panel en `/panel/` |
| Neon | Catálogo, proyectos, perfil y sesiones en PostgreSQL |

El sitio usa HTML, CSS y JavaScript sin compilación. Node.js sirve las páginas y la API. PostgreSQL conserva los datos en el esquema `ars`. El cotizador sigue preparando un mensaje para WhatsApp. Los proyectos se registran desde el panel.

## Administrar el sitio

1. Abre `/panel/` en el sitio de Render. En el primer acceso, consulta el código privado `ADMIN_SETUP_TOKEN` en la pestaña **Environment** del servicio.
2. Escribe tu nombre, el código y una contraseña de al menos 14 caracteres. El usuario inicial es `admin`. Tras crear la cuenta, el código inicial queda desactivado.
3. Usa **Proyectos** para registrar, buscar, actualizar y archivar encargos. En **Servicios** puedes cambiar qué aparece en el catálogo y el cotizador. En **Mi perfil** puedes cambiar tu nombre, usuario, correo y contraseña.

El enlace de GitHub Pages es una segunda entrada al sitio público. El sitio de Render publica el catálogo directamente desde PostgreSQL. En GitHub Pages, el catálogo incluido en el HTML sirve de respaldo si no se puede contactar con Render.

## Desarrollo y migraciones

Requisitos mínimos: Node.js 22 y una base PostgreSQL. Copia `.env.example` a `.env` y configura las conexiones de tu entorno.

```sh
npm ci
npm run db:migrate
npm run dev
```

Usa una conexión directa con permisos DDL en `MIGRATION_DATABASE_URL`. Para el servidor, configura `DATABASE_URL` con el rol de lectura y escritura del esquema `ars`. Prueba cada migración nueva primero en una rama de Neon y aplícala antes de desplegar el código que la necesita. Los cambios de catálogo se conservan al volver a ejecutar las migraciones.

La cuenta de prueba `admin` con contraseña `admin` se crea solo si activas `LOCAL_DEMO_ADMIN=true` y apuntas a una base PostgreSQL local. Usa una base desechable para esa prueba.

## Publicar en Render

El archivo `render.yaml` describe el servicio. Configura `DATABASE_URL` y `ADMIN_SETUP_TOKEN` como variables privadas. Render proporciona `PORT` y `RENDER_EXTERNAL_URL`. Para un dominio propio, usa `PUBLIC_URL` con la URL HTTPS canónica y actualiza la copia de GitHub Pages. `/healthz` comprueba que el servicio puede consultar el catálogo en PostgreSQL.

Los testimonios se publican con fotografías referenciales. Los ejercicios de investigación tienen sus propias tablas y visualizaciones, definidas en `assets/content.js`.
