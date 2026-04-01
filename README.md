# CodeHive App

CodeHive App es la aplicacion web desde la que se opera el sistema: login, panel interno, lectura de workspaces, despliegues y gestion del bot de Telegram.

No funciona sola. Esta app depende de **CodeHive API** (repositorio complementario: `code-hive-api`), que ejecuta jobs, planificaciones y operaciones sobre los proyectos del servidor.

## Como encaja en el sistema

- `codehive-app`: interfaz web y capa de orquestacion
- `codehive-api`: ejecucion de tareas y control de workspaces
- `traefik`: exposicion publica de servicios
- `workspaces`: proyectos fuente gestionados por CodeHive

Si vas a publicar este proyecto, publica tambien la API y documenta ambos juntos.

## Que hace

- login con sesion persistente
- panel web para operar CodeHive
- proxy seguro hacia la API interna
- gestion de despliegues de workspaces
- integracion con Telegram por webhook
- seguimiento de jobs y estado conversacional del bot

## Stack

- frontend: Vue 3
- backend: Express
- sesiones por fichero
- Docker Compose para despliegue

## Variables de entorno

Copia `.env.example` a `.env` y completa los valores reales.

Variables importantes:

- `SESSION_SECRET`
- `APP_USERNAME`
- `APP_PASSWORD`
- `CODEHIVE_API_BASE_URL`
- `CODEHIVE_API_KEY`
- `TELEGRAM_ENABLED`
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_WEBHOOK_SECRET`
- `TELEGRAM_WEBHOOK_BASE_URL`
- `TELEGRAM_ALLOWED_CHAT_IDS`

No subas nunca `.env` al repositorio.

## Desarrollo

```bash
npm --prefix server install
npm --prefix client install
npm run dev
```

## Produccion

```bash
npm --prefix server install
npm --prefix client install
npm run build
npm start
```

## Despliegue

La app necesita acceso a tres piezas del sistema:

- el socket Docker del host
- la configuracion dinamica del proxy
- la carpeta de workspaces y estado persistente

El compose de produccion ya contempla este escenario, pero los valores reales deben inyectarse por entorno y no quedar hardcodeados en un repo publico.

## Relacion con CodeHive API

Esta app no sustituye a la API.

- la app recibe peticiones del navegador y de Telegram
- la API ejecuta trabajo real sobre el servidor
- la app depende de la API para lanzar tareas, consultar jobs y operar workspaces

Si la API no esta disponible, la app puede seguir levantando, pero gran parte de la operativa quedara inutilizable.

## Publicacion en GitHub

Antes de subir esta carpeta a GitHub hay que revisar:

- `.env`
- tokens de Telegram
- contrasenas internas
- secretos de sesion
- rutas operativas del servidor que no deban hacerse publicas

## Licencia

Pendiente de definir.
