const express = require('express')
const config = require('../config')
const telegramClient = require('../services/telegramClient')
const { handleUpdate } = require('../services/telegramOrchestrator')

const router = express.Router()

router.get('/health', (req, res) => {
  res.json({ status: config.telegramEnabled ? 'enabled' : 'disabled' })
})

router.post('/webhook/:secret', async (req, res, next) => {
  try {
    if (!config.telegramEnabled) {
      return res.status(503).json({ error: 'telegram_disabled', message: 'Telegram no esta activado.' })
    }
    if (!config.telegramWebhookSecret || req.params.secret !== config.telegramWebhookSecret) {
      return res.status(403).json({ error: 'forbidden', message: 'Webhook de Telegram no autorizado.' })
    }

    await handleUpdate(req.body)
    return res.json({ ok: true })
  } catch (error) {
    try {
      const chatId = req.body?.message?.chat?.id || req.body?.callback_query?.message?.chat?.id
      const callbackId = req.body?.callback_query?.id
      const message = error?.payload?.message || error?.message || 'Ha ocurrido un error procesando tu mensaje.'

      if (callbackId) {
        await telegramClient.answerCallbackQuery(callbackId, 'No he podido completar la acción')
      }

      if (chatId) {
        await telegramClient.sendMessage(chatId, `⚠️ <b>No he podido completar la acción</b>\n\n${message}`, { parse_mode: 'HTML' })
      }
    } catch (notifyError) {
      console.error('Error notificando fallo de Telegram:', notifyError)
    }

    console.error('Error procesando webhook de Telegram:', error)
    return res.json({ ok: true })
  }
})

module.exports = router
