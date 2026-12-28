# Ars Quaerendi · v1.1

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
3. En **Equipo**, la cuenta administradora puede crear colaboradores, editar sus datos, desactivar accesos y asignar contraseñas temporales. El colaborador cambia su contraseña al iniciar su primera sesión. Las cuentas de colaborador pueden trabajar con proyectos y consultar los servicios.
4. Usa **Resumen** para ver entregas, seguimientos y saldos. En **Proyectos** registra encargos, asigna responsables, actualiza estados y lleva una bitácora de notas. Los importes se registran en soles. En **Servicios** puedes cambiar qué aparece en el catálogo y el cotizador.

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

## Conectar Gmail

La sección **Correo** está disponible para el administrador. Permite enviar mensajes de seguimiento y entrega a la dirección registrada en el proyecto, con confirmación antes del envío. El panel guarda en el historial el asunto y el destinatario de los mensajes confirmados por Gmail.

1. [Habilita Gmail API en Google Cloud](https://console.cloud.google.com/apis/library/gmail.googleapis.com) y crea un cliente OAuth de tipo **Aplicación web**. Registra exactamente `https://ars-quaerendi.onrender.com/api/admin/gmail/callback` como URI de redirección. Si la aplicación está en modo de pruebas, añade el Gmail remitente como usuario de prueba.
2. En **Environment** de Render, define `GOOGLE_OAUTH_CLIENT_ID` y `GOOGLE_OAUTH_CLIENT_SECRET`. Mantén `GMAIL_TOKEN_KEY` como clave privada de 32 bytes en base64url. Si otro entorno aún no la tiene, genérala con `node -p "require('node:crypto').randomBytes(32).toString('base64url')"` y guárdala en ese entorno.
3. Después del despliegue, abre **Correo**, pulsa **Conectar Gmail** y autoriza la cuenta remitente. Desde **Seguimiento** de un proyecto con correo registrado, pulsa **Preparar correo**.

La integración solicita permiso de envío y la identidad de la cuenta. Las plantillas también pueden abrirse como borradores en una aplicación de correo. Los correos directos requieren una acción explícita en el panel.
