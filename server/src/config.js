const path = require('path')

function required(name, fallback) {
  const value = process.env[name] || fallback
  if (!value) {
    throw new Error(`Falta la variable ${name}`)
  }
  return value
}

const isProduction = process.env.NODE_ENV === 'production'

module.exports = {
  isProduction,
  port: Number(process.env.PORT || 3200),
  sessionSecret: required('SESSION_SECRET', 'change-me'),
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'codehive_app_session',
  appUsername: required('APP_USERNAME', 'admin'),
  appPassword: required('APP_PASSWORD', 'change-me'),
  codehiveApiBaseUrl: required('CODEHIVE_API_BASE_URL', 'https://api.code-hive.space'),
  codehiveApiKey: required('CODEHIVE_API_KEY', ''),
  codehiveWorkspacesPath: process.env.CODEHIVE_WORKSPACES_PATH || '/home/codehive/codehive-data/workspaces/projects',
  sessionFilePath: process.env.SESSION_FILE_PATH || path.resolve(__dirname, '../sessions'),
  appDataPath: process.env.APP_DATA_PATH || path.resolve(__dirname, '../data'),
  clientDistPath: path.resolve(__dirname, '../../client/dist'),
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramWebhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || '',
  telegramWebhookBaseUrl: process.env.TELEGRAM_WEBHOOK_BASE_URL || 'https://app.code-hive.space',
  telegramEnabled: process.env.TELEGRAM_ENABLED === '1' || process.env.TELEGRAM_ENABLED === 'true',
  telegramAllowedChatIds: (process.env.TELEGRAM_ALLOWED_CHAT_IDS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean)
}
