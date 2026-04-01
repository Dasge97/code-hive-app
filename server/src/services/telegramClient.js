const axios = require('axios')
const config = require('../config')

function ensureEnabled() {
  if (!config.telegramBotToken) {
    const error = new Error('Telegram no esta configurado.')
    error.statusCode = 503
    error.payload = { error: 'telegram_not_configured', message: error.message }
    throw error
  }
}

function client() {
  ensureEnabled()
  return axios.create({
    baseURL: `https://api.telegram.org/bot${config.telegramBotToken}`,
    timeout: 30000
  })
}

async function apiCall(method, payload) {
  const response = await client().post(`/${method}`, payload)
  return response.data
}

async function sendMessage(chatId, text, extra = {}) {
  const payload = {
    chat_id: chatId,
    text,
    ...extra
  }

  if (!Object.prototype.hasOwnProperty.call(extra, 'parse_mode')) {
    payload.parse_mode = 'HTML'
  }

  return apiCall('sendMessage', {
    ...payload
  })
}

async function answerCallbackQuery(callbackQueryId, text) {
  return apiCall('answerCallbackQuery', {
    callback_query_id: callbackQueryId,
    text,
    show_alert: false
  })
}

async function sendChatAction(chatId, action = 'typing') {
  return apiCall('sendChatAction', {
    chat_id: chatId,
    action
  })
}


async function editMessageText(chatId, messageId, text, extra = {}) {
  return apiCall('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    ...extra
  })
}

async function pinChatMessage(chatId, messageId) {
  return apiCall('pinChatMessage', {
    chat_id: chatId,
    message_id: messageId,
    disable_notification: true
  })
}

async function setWebhook() {
  if (!config.telegramWebhookSecret) {
    const error = new Error('Falta TELEGRAM_WEBHOOK_SECRET para registrar el webhook.')
    error.statusCode = 500
    throw error
  }

  return apiCall('setWebhook', {
    url: `${config.telegramWebhookBaseUrl}/telegram/webhook/${config.telegramWebhookSecret}`
  })
}

module.exports = {
  sendMessage,
  editMessageText,
  pinChatMessage,
  sendChatAction,
  answerCallbackQuery,
  setWebhook
}
