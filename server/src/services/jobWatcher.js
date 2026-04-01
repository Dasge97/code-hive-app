const { request } = require('./codehiveClient')
const { listWatchers, addWatcher, removeWatcher, getConversation, saveConversation } = require('./stateStore')
const formatter = require('./messageFormatter')
const telegramClient = require('./telegramClient')
const { pinnedStatus } = require('./messageFormatter')

const activeTimers = new Map()

async function checkWatcher(watcher) {
  const result = await request({ method: 'GET', url: `/jobs/${encodeURIComponent(watcher.job_id)}/result` })
  if (result.status === 'completed' || result.status === 'failed') {
    const message = result.status === 'completed'
      ? formatter.jobFinished(watcher.workspace, watcher.type, result)
      : formatter.jobFailed(watcher.workspace, watcher.type, result)
    const state = getConversation(watcher.chat_id)
    const nextState = saveConversation(watcher.chat_id, {
      ...state,
      mode: 'normal',
      last_job_id: watcher.job_id,
      last_job_type: watcher.type,
      last_result_summary: result.result_summary || null
    })
    if (nextState.pinned_status_message_id) {
      try {
        await telegramClient.editMessageText(watcher.chat_id, nextState.pinned_status_message_id, pinnedStatus(nextState))
      } catch (error) {
        // Ignore pinned status sync errors from watcher.
      }
    }
    await telegramClient.sendMessage(watcher.chat_id, message)
    removeWatcher(watcher.job_id)
    clearInterval(activeTimers.get(watcher.job_id))
    activeTimers.delete(watcher.job_id)
  }
}

function startSingleWatcher(watcher) {
  if (activeTimers.has(watcher.job_id)) {
    return
  }

  const timer = setInterval(() => {
    checkWatcher(watcher).catch((error) => {
      console.error('Error vigilando job de Telegram:', error)
    })
  }, 5000)

  activeTimers.set(watcher.job_id, timer)
  checkWatcher(watcher).catch((error) => {
    console.error('Error inicial vigilando job de Telegram:', error)
  })
}

function startWatching(watcher) {
  addWatcher(watcher)
  startSingleWatcher(watcher)
}

function resumeWatchers() {
  for (const watcher of listWatchers()) {
    startSingleWatcher(watcher)
  }
}

module.exports = {
  startWatching,
  resumeWatchers
}
