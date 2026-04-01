const fs = require('fs')
const path = require('path')
const config = require('../config')

const stateDir = path.join(config.appDataPath, 'telegram')
const conversationsFile = path.join(stateDir, 'conversations.json')
const watchersFile = path.join(stateDir, 'watchers.json')

function ensureDir() {
  fs.mkdirSync(stateDir, { recursive: true })
}

function readJson(filePath, fallback) {
  ensureDir()
  if (!fs.existsSync(filePath)) {
    return fallback
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'))
  } catch (error) {
    return fallback
  }
}

function writeJson(filePath, data) {
  ensureDir()
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

function getConversation(chatId) {
  const conversations = readJson(conversationsFile, {})
  return conversations[String(chatId)] || {
    chat_id: String(chatId),
    workspace_active: null,
    mode: 'normal',
    plan_session_id: null,
    awaiting: null,
    last_job_id: null,
    last_job_type: null,
    last_result_summary: null,
    pinned_status_message_id: null,
    updated_at: null
  }
}

function saveConversation(chatId, state) {
  const conversations = readJson(conversationsFile, {})
  conversations[String(chatId)] = {
    ...state,
    chat_id: String(chatId),
    updated_at: new Date().toISOString()
  }
  writeJson(conversationsFile, conversations)
  return conversations[String(chatId)]
}

function listWatchers() {
  return readJson(watchersFile, [])
}

function saveWatchers(watchers) {
  writeJson(watchersFile, watchers)
}

function addWatcher(watcher) {
  const watchers = listWatchers().filter((item) => item.job_id !== watcher.job_id)
  watchers.push({ ...watcher, created_at: new Date().toISOString() })
  saveWatchers(watchers)
}

function removeWatcher(jobId) {
  saveWatchers(listWatchers().filter((item) => item.job_id !== jobId))
}

module.exports = {
  getConversation,
  saveConversation,
  listWatchers,
  addWatcher,
  removeWatcher,
  ensureDir
}
