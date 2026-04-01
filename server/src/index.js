require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') })

const express = require('express')
const session = require('express-session')
const FileStoreFactory = require('session-file-store')
const morgan = require('morgan')
const path = require('path')
const fs = require('fs')
const config = require('./config')
const authRoutes = require('./routes/auth')
const apiRoutes = require('./routes/api')
const telegramRoutes = require('./routes/telegram')
const authRequired = require('./middleware/authRequired')
const { ensureDir } = require('./services/stateStore')
const { resumeWatchers } = require('./services/jobWatcher')

const app = express()
const FileStore = FileStoreFactory(session)

fs.mkdirSync(config.sessionFilePath, { recursive: true })
fs.mkdirSync(config.appDataPath, { recursive: true })
ensureDir()

app.set('trust proxy', true)
app.use(morgan('tiny'))
app.use(express.json({ limit: '1mb' }))
app.use(session({
  name: config.sessionCookieName,
  secret: config.sessionSecret,
  store: new FileStore({
    path: config.sessionFilePath,
    ttl: 60 * 60 * 24 * 7,
    retries: 0
  }),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProduction,
    maxAge: 1000 * 60 * 60 * 24 * 7
  }
}))

app.use('/auth', authRoutes)
app.get('/health', (req, res) => {
  res.json({ status: 'ok' })
})
app.use('/telegram', telegramRoutes)
app.use('/api', authRequired, apiRoutes)

if (config.isProduction) {
  app.use(express.static(config.clientDistPath))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/auth')) {
      return next()
    }

    return res.sendFile(path.join(config.clientDistPath, 'index.html'))
  })
}

app.use((error, req, res, next) => {
  const statusCode = error.statusCode || 500
  if (statusCode >= 500) {
    console.error(error)
  }

  res.status(statusCode).json(error.payload || {
    error: 'internal_error',
    message: error.message || 'Ha ocurrido un error interno.'
  })
})

app.listen(config.port, () => {
  resumeWatchers()
  console.log(`CodeHive App escuchando en el puerto ${config.port}`)
})
