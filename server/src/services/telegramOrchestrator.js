const { request } = require('./codehiveClient')
const telegramClient = require('./telegramClient')
const formatter = require('./messageFormatter')
const { buildReadmeSummary } = require('./readmeService')
const { deployWorkspace, redeployWorkspace, stopDeployment, getDeployment } = require('./deploy/deployService')
const { getConversation, saveConversation } = require('./stateStore')
const { startWatching } = require('./jobWatcher')
const config = require('../config')

function removeReplyKeyboard() {
  return {
    remove_keyboard: true
  }
}

function extractChoicesFromReply(reply) {
  return String(reply || '')
    .split('\n')
    .map((line) => line.trim())
    .map((line) => {
      const match = line.match(/^([A-C])\)\s+(.+)$/)
      return match ? { id: match[1], label: match[2] } : null
    })
    .filter(Boolean)
}

function normalizePlannerInput(text) {
  const trimmed = (text || '').trim()
  const match = trimmed.match(/^([A-C])\)/i)
  if (match) {
    return match[1].toUpperCase()
  }
  return trimmed
}

async function sendPlannerReply(chatId, payload) {
  await telegramClient.sendChatAction(chatId, 'typing')
  await telegramClient.sendMessage(chatId, payload.reply, { reply_markup: removeReplyKeyboard() })

  if (payload.can_finish) {
    await telegramClient.sendMessage(chatId, '✅ <b>Ya tengo suficiente para cerrar el spec.</b>\n\nUsa <code>/done</code> cuando quieras.', { reply_markup: removeReplyKeyboard(), parse_mode: 'HTML' })
  }
}


async function syncPinnedStatus(chatId, state) {
  const deployment = state.workspace_active ? getDeployment(state.workspace_active) : null
  const content = formatter.pinnedStatus(state, deployment)

  if (state.pinned_status_message_id) {
    try {
      await telegramClient.editMessageText(chatId, state.pinned_status_message_id, content)
      return state
    } catch (error) {
      // Recreate if editing fails.
    }
  }

  const sent = await telegramClient.sendMessage(chatId, content)
  const messageId = sent.result?.message_id || sent.message_id
  if (messageId) {
    try {
      await telegramClient.pinChatMessage(chatId, messageId)
    } catch (error) {
      // Ignore pin failures.
    }
    const nextState = saveConversation(chatId, { ...state, pinned_status_message_id: messageId })
    return nextState
  }

  return state
}

async function requireWorkspace(state, chatId) {
  if (!state.workspace_active) {
    await telegramClient.sendMessage(chatId, formatter.workspaceRequired(), { reply_markup: removeReplyKeyboard() })
    return false
  }
  return true
}

async function handleCommand(chatId, text, state) {
  const [commandRaw, ...rest] = text.trim().split(' ')
  const command = commandRaw.toLowerCase()
  const args = rest.join(' ').trim()

  if (command === '/start') {
    const persisted = await syncPinnedStatus(chatId, state)
    await telegramClient.sendMessage(chatId, formatter.startMessage(persisted), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/help') {
    const persisted = await syncPinnedStatus(chatId, state)
    await telegramClient.sendMessage(chatId, formatter.helpMessage(persisted), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/new') {
    if (!args) {
      await telegramClient.sendMessage(chatId, 'Necesito un nombre. Ejemplo: <code>/new tdd</code>', { parse_mode: 'HTML' })
      return state
    }
    await request({ method: 'POST', url: '/workspace/create', data: { name: args } })
    const nextState = { ...state, workspace_active: args, mode: 'normal', plan_session_id: null, awaiting: null }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    await telegramClient.sendMessage(chatId, formatter.projectCreated(args), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/use') {
    if (!args) {
      await telegramClient.sendMessage(chatId, 'Indica el nombre del proyecto. Ejemplo: <code>/use tdd</code>', { parse_mode: 'HTML' })
      return state
    }
    await request({ method: 'GET', url: `/workspace/${encodeURIComponent(args)}` })
    const nextState = { ...state, workspace_active: args, mode: 'normal', plan_session_id: null, awaiting: null }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    await telegramClient.sendMessage(chatId, formatter.projectActivated(args), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/projects') {
    const data = await request({ method: 'GET', url: '/workspaces' })
    const deployments = Object.fromEntries(
      (data.workspaces || []).map((workspace) => [workspace.name, getDeployment(workspace.name)]).filter(([, deployment]) => deployment)
    )
    await telegramClient.sendMessage(chatId, formatter.projectsList(data.workspaces || [], state.workspace_active, deployments), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/status') {
    if (!await requireWorkspace(state, chatId)) return state
    const workspace = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(state.workspace_active)}` })
    const activePlan = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/active` })
    const jobsPayload = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(state.workspace_active)}/jobs` })
    const deployment = getDeployment(state.workspace_active)
    await telegramClient.sendMessage(chatId, formatter.statusMessage(state, workspace, activePlan.session, jobsPayload.jobs?.[0], deployment), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/plan') {
    if (!await requireWorkspace(state, chatId)) return state
    await telegramClient.sendChatAction(chatId, 'typing')
    await telegramClient.sendMessage(chatId, formatter.planStarted(state.workspace_active), { reply_markup: removeReplyKeyboard() })
    const plan = await request({ method: 'POST', url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/start`, data: {} })
    const nextState = { ...state, mode: 'plan', plan_session_id: plan.session_id, awaiting: 'message' }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)

    if (plan.last_response) {
      await sendPlannerReply(chatId, {
        reply: plan.last_response,
        choices: extractChoicesFromReply(plan.last_response),
        can_finish: Boolean(plan.ready_to_finalize)
      })
      return persisted
    }

    const kickoff = await request({
      method: 'POST',
      url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/message`,
      data: {
        message: 'Quiero empezar la planificación. Hazme la primera pregunta más importante para definir el spec.'
      }
    })
    const resumedState = saveConversation(chatId, {
      ...persisted,
      plan_session_id: kickoff.session_id,
      awaiting: kickoff.expecting || 'message'
    })
    await syncPinnedStatus(chatId, resumedState)
    await sendPlannerReply(chatId, kickoff)
    return resumedState
  }

  if (command === '/done') {
    if (!await requireWorkspace(state, chatId)) return state
    await telegramClient.sendChatAction(chatId, 'typing')
    await telegramClient.sendMessage(chatId, formatter.planFinishing(state.workspace_active))
    const result = await request({ method: 'POST', url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/finish`, data: {} })
    const nextState = { ...state, mode: 'normal', awaiting: null, plan_session_id: null }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    await telegramClient.sendMessage(chatId, formatter.planFinished(state.workspace_active), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/cancel') {
    if (!await requireWorkspace(state, chatId)) return state
    await request({ method: 'POST', url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/cancel`, data: {} })
    const nextState = { ...state, mode: 'normal', awaiting: null, plan_session_id: null }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    await telegramClient.sendMessage(chatId, formatter.planCancelled(state.workspace_active), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/spec') {
    if (!await requireWorkspace(state, chatId)) return state
    const result = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(state.workspace_active)}/spec` })
    await telegramClient.sendMessage(chatId, formatter.specPreview(state.workspace_active, result.spec || ''), { reply_markup: removeReplyKeyboard() })
    for (const chunk of formatter.specChunks(result.spec || '')) {
      await telegramClient.sendMessage(chatId, chunk, { parse_mode: 'HTML' })
    }
    return state
  }

  if (command === '/readme') {
    if (!await requireWorkspace(state, chatId)) return state
    const specPayload = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(state.workspace_active)}/spec` })
    const readme = buildReadmeSummary(state.workspace_active, specPayload.spec || '')
    await telegramClient.sendMessage(chatId, formatter.readmeSummary(readme), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/build') {
    if (!await requireWorkspace(state, chatId)) return state
    await telegramClient.sendChatAction(chatId, 'typing')
    const result = await request({ method: 'POST', url: `/workspace/${encodeURIComponent(state.workspace_active)}/run`, data: {} })
    await telegramClient.sendMessage(chatId, formatter.buildStarting(state.workspace_active))
    const nextState = { ...state, last_job_id: result.job_id, last_job_type: result.job_type, mode: 'build_running' }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    startWatching({ job_id: result.job_id, workspace: state.workspace_active, type: result.job_type, chat_id: chatId })
    await telegramClient.sendMessage(chatId, formatter.buildStarted(state.workspace_active), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  if (command === '/deploy') {
    if (!await requireWorkspace(state, chatId)) return state
    if (!args) {
      await telegramClient.sendMessage(chatId, 'Necesito un dominio completo. Ejemplo: /deploy demo.code-hive.space')
      return state
    }
    await telegramClient.sendChatAction(chatId, 'typing')
    await telegramClient.sendMessage(chatId, formatter.deployStarted(state.workspace_active, args))
    const deployment = await deployWorkspace(state.workspace_active, args)
    await telegramClient.sendMessage(chatId, formatter.deployFinished(state.workspace_active, deployment), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/redeploy') {
    if (!await requireWorkspace(state, chatId)) return state
    await telegramClient.sendChatAction(chatId, 'typing')
    const deployment = await redeployWorkspace(state.workspace_active)
    await telegramClient.sendMessage(chatId, formatter.deployFinished(state.workspace_active, deployment), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/stop') {
    if (!await requireWorkspace(state, chatId)) return state
    const deployment = await stopDeployment(state.workspace_active)
    if (!deployment) {
      await telegramClient.sendMessage(chatId, 'No hay ningún despliegue activo para este proyecto.', { reply_markup: removeReplyKeyboard() })
      return state
    }
    await telegramClient.sendMessage(chatId, formatter.deployStopped(state.workspace_active), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/url') {
    if (!await requireWorkspace(state, chatId)) return state
    await telegramClient.sendMessage(chatId, formatter.deployInfo(getDeployment(state.workspace_active)), { reply_markup: removeReplyKeyboard() })
    return state
  }

  if (command === '/task') {
    if (!await requireWorkspace(state, chatId)) return state
    if (!args) {
      await telegramClient.sendMessage(chatId, 'Necesito una instrucción. Ejemplo: <code>/task añade filtros</code>', { parse_mode: 'HTML' })
      return state
    }
    await telegramClient.sendChatAction(chatId, 'typing')
    const result = await request({ method: 'POST', url: `/workspace/${encodeURIComponent(state.workspace_active)}/add`, data: { instruction: args } })
    await telegramClient.sendMessage(chatId, formatter.taskStarting(state.workspace_active, args))
    const nextState = { ...state, last_job_id: result.job_id, last_job_type: result.job_type, mode: 'task_running' }
    const persisted = saveConversation(chatId, nextState)
    await syncPinnedStatus(chatId, persisted)
    startWatching({ job_id: result.job_id, workspace: state.workspace_active, type: result.job_type, chat_id: chatId })
    await telegramClient.sendMessage(chatId, formatter.taskStarted(state.workspace_active, args), { reply_markup: removeReplyKeyboard() })
    return persisted
  }

  await telegramClient.sendMessage(chatId, 'No reconozco ese comando. Usa `/help` para ver opciones.', { reply_markup: removeReplyKeyboard() })
  return state
}

async function handlePlannerText(chatId, text, state) {
  await telegramClient.sendChatAction(chatId, 'typing')
  await telegramClient.sendMessage(chatId, formatter.planningInProgress(state.workspace_active))
  const payload = await request({
    method: 'POST',
    url: `/workspace/${encodeURIComponent(state.workspace_active)}/plan/message`,
    data: { message: normalizePlannerInput(text) }
  })
  const nextState = { ...state, mode: 'plan', plan_session_id: payload.session_id, awaiting: payload.expecting }
  const persisted = saveConversation(chatId, nextState)
  await syncPinnedStatus(chatId, persisted)
  await sendPlannerReply(chatId, payload)
  return persisted
}

async function handleCallback(callbackQuery) {
  await telegramClient.answerCallbackQuery(callbackQuery.id, 'Esta accion ya no usa botones. Responde por texto o con comandos.')
  return null
}

async function handleMessage(message) {
  const chatId = message.chat.id
  const text = (message.text || '').trim()
  const state = getConversation(chatId)

  if (!text) {
    return state
  }

  if (message.pinned_message || message.new_chat_title || message.new_chat_photo || message.delete_chat_photo || message.group_chat_created || message.supergroup_chat_created || message.channel_chat_created) {
    return state
  }

  if (text.startsWith('/')) {
    return handleCommand(chatId, text, state)
  }

  if (state.mode === 'plan' && state.workspace_active) {
    return handlePlannerText(chatId, text, state)
  }

  await telegramClient.sendMessage(chatId, 'No estoy esperando texto libre ahora mismo. Usa <code>/plan</code>, <code>/build</code>, <code>/task ...</code> o <code>/status</code>.', { reply_markup: removeReplyKeyboard(), parse_mode: 'HTML' })
  return state
}

async function handleUpdate(update) {
  const chatId = update?.message?.chat?.id || update?.callback_query?.message?.chat?.id
  if (config.telegramAllowedChatIds.length > 0 && chatId && !config.telegramAllowedChatIds.includes(String(chatId))) {
    return null
  }

  if (update.callback_query) {
    return handleCallback(update.callback_query)
  }
  if (update.message) {
    return handleMessage(update.message)
  }
  return null
}

module.exports = {
  handleUpdate
}
