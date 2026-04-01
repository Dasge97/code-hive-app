function block(...lines) {
  return lines.filter(Boolean).join('\n')
}

function trimText(text, limit = 900) {
  if (!text) return ''
  return text.length > limit ? `${text.slice(0, limit - 3)}...` : text
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

function headline(emoji, title) {
  return `${emoji} <b>${escapeHtml(title)}</b>`
}

function code(text) {
  return `<code>${escapeHtml(text)}</code>`
}

function muted(text) {
  return escapeHtml(text)
}

function commandLine(command, description) {
  return `• ${code(command)}  —  ${escapeHtml(description)}`
}

function bullet(text) {
  return `• ${escapeHtml(text)}`
}

function bullets(items) {
  return items.filter(Boolean).map((item) => `• ${escapeHtml(item)}`).join('\n')
}

function humanStatus(status) {
  const value = String(status || '').toLowerCase()
  if (value === 'idle') return 'listo'
  if (value === 'running') return 'en marcha'
  if (value === 'completed') return 'completado'
  if (value === 'failed') return 'fallido'
  if (value === 'live') return 'publicado'
  if (value === 'stopped') return 'detenido'
  return value || 'listo'
}

function titled(emoji, title, ...rest) {
  return block(headline(emoji, title), '', ...rest)
}

function pinnedStatus(state, deployment) {
  const modeMap = {
    normal: 'listo',
    plan: 'planificación',
    build_running: 'build en marcha',
    task_running: 'tarea en marcha'
  }

  return titled(
    '📌',
    'Estado actual',
    `Proyecto: ${state.workspace_active ? code(state.workspace_active) : '<i>ninguno</i>'}`,
    `Modo: <b>${escapeHtml(modeMap[state.mode] || humanStatus(state.mode))}</b>`,
    deployment ? `Deploy: <b>${escapeHtml(humanStatus(deployment.status))}</b>${deployment.domain ? ` · ${code(deployment.domain)}` : ''}` : null,
    state.last_result_summary ? `Último resultado: ${escapeHtml(trimText(state.last_result_summary, 140))}` : null,
    '',
    state.workspace_active ? `Siguiente paso: ${code('/plan')}, ${code('/build')} o ${code('/task')}` : `Siguiente paso: ${code('/new <nombre>')}`
  )
}

function workspaceRequired() {
  return titled('⚠️', 'No hay proyecto activo', `Usa ${code('/new <nombre>')} para crear uno o ${code('/use <nombre>')} para activar uno existente.`)
}

function helpMessage(state) {
  return titled(
    '🤖',
    'CodeHive Bot',
    state.workspace_active ? `Proyecto activo: ${code(state.workspace_active)}` : 'Proyecto activo: <i>ninguno</i>',
    '',
    '<b>PROYECTOS</b>',
    commandLine('/new <nombre>', 'crear proyecto'),
    commandLine('/use <nombre>', 'cambiar de proyecto'),
    commandLine('/projects', 'ver proyectos'),
    commandLine('/status', 'ver estado actual'),
    '',
    '<b>PLANIFICACIÓN</b>',
    commandLine('/plan', 'empezar o retomar planificación'),
    commandLine('/done', 'cerrar el spec'),
    commandLine('/cancel', 'cancelar planificación'),
    commandLine('/spec', 'ver spec completo'),
    commandLine('/readme', 'ver resumen del proyecto'),
    '',
    '<b>EJECUCIÓN</b>',
    commandLine('/build', 'lanzar build'),
    commandLine('/task <texto>', 'añadir cambio puntual'),
    '',
    '<b>DESPLIEGUE</b>',
    commandLine('/deploy <dominio>', 'desplegar el proyecto'),
    commandLine('/redeploy', 'reconstruir y publicar de nuevo'),
    commandLine('/stop', 'parar el despliegue actual'),
    commandLine('/url', 'ver URL desplegada actual')
  )
}

function readmeSummary(readme) {
  return titled(
    '🧾',
    readme.title || `Resumen de ${readme.workspace}`,
    `<b>Qué es</b>\n${escapeHtml(readme.summary || 'Sin resumen disponible.')}`,
    readme.objective ? '' : null,
    readme.objective ? `<b>Objetivo</b>\n${escapeHtml(readme.objective)}` : null,
    readme.includes?.length ? '' : null,
    readme.includes?.length ? '<b>Incluye</b>' : null,
    readme.includes?.length ? readme.includes.map((item) => bullet(item)).join('\n') : null,
    readme.excludes?.length ? '' : null,
    readme.excludes?.length ? '<b>No incluye por ahora</b>' : null,
    readme.excludes?.length ? readme.excludes.map((item) => bullet(item)).join('\n') : null,
    '',
    `💡 Si quieres más detalle, usa ${code('/spec')}.`
  )
}

function startMessage(state) {
  return titled(
    '👋',
    'Ya estoy listo',
    state.workspace_active ? `Proyecto activo: ${code(state.workspace_active)}` : 'Proyecto activo: <i>ninguno</i>',
    '',
    state.workspace_active
      ? `Puedes seguir con ${code('/plan')}, revisar ${code('/spec')} o lanzar ${code('/build')}.`
      : `Empieza con ${code('/new <nombre>')} para crear tu siguiente proyecto.`
  )
}

function projectCreated(workspace) {
  return titled('✅', 'Proyecto creado', `Activo: ${code(workspace)}`, '', `Siguiente paso: ${code('/plan')}`)
}

function projectActivated(workspace, extra) {
  return titled('📁', 'Proyecto activo', `Ahora estoy trabajando sobre ${code(workspace)}.`, '', extra || `Puedes seguir con ${code('/plan')}, ${code('/spec')} o ${code('/build')}.`)
}

function projectsList(workspaces, active, deployments = {}) {
  if (!workspaces.length) {
    return titled('📚', 'Todavía no hay proyectos', `Usa ${code('/new <nombre>')} para crear el primero.`)
  }

  const lines = workspaces.slice(0, 20).map((workspace) => {
    const marker = workspace.name === active ? '📍' : '•'
    const deployment = deployments[workspace.name]
    const deploySuffix = deployment && deployment.status === 'live'
      ? ` · desplegado`
      : ''
      return `${marker} ${code(workspace.name)} — ${escapeHtml(humanStatus(workspace.status))}${deploySuffix}`
  })

  return titled('📚', 'Tus proyectos', lines.join('\n'))
}

function statusMessage(state, workspace, activePlan, latestJob, deployment) {
  return titled(
    '📊',
    `Estado de ${workspace.name}`,
    block(
      bullet(`Workspace: ${humanStatus(workspace.status)}`),
      deployment ? bullet(`Despliegue: ${deployment.status}${deployment.url ? ` · ${deployment.url}` : ''}`) : '',
      activePlan ? bullet('Planificación activa') : '',
      activePlan?.last_response ? bullet(`Último turno: ${trimText(activePlan.last_response.split('\n')[0], 140)}`) : '',
      latestJob ? bullet(`Último job: ${latestJob.type} (${latestJob.status})`) : '',
      latestJob?.result_summary ? bullet(`Resultado: ${trimText(latestJob.result_summary, 180)}`) : ''
    ),
    '',
    state.mode === 'plan'
      ? `💡 Sigue respondiendo al planner o usa ${code('/done')}.`
      : `💡 Puedes seguir con ${code('/plan')}, ${code('/build')} o ${code('/task')}.`
  )
}

function planStarted(workspace) {
  return titled('🧠', 'Planificación iniciada', `Proyecto: ${code(workspace)}`, '', 'Estoy preparando la primera pregunta...', `Responde en texto. Si quieres cerrar, usa ${code('/done')}.`)
}

function choiceSelected(choiceId, label) {
  return titled('👉', 'Opción elegida', escapeHtml(label ? `${choiceId}) ${label}` : `Has elegido ${choiceId}.`))
}

function planningInProgress(workspace) {
  return titled('🧠', 'Sigo con la planificación', `Proyecto: ${code(workspace)}`, '', 'Dame unos segundos.')
}

function planCancelled(workspace) {
  return titled('⚠️', 'Planificación cancelada', `No he tocado el spec actual de ${code(workspace)}.`)
}

function planFinished(workspace) {
  return titled('✅', 'Planificación cerrada', `El spec de ${code(workspace)} ya está guardado.`, '', `Siguiente paso: ${code('/build')}`)
}

function planFinishing(workspace) {
  return titled('🧠', 'Cerrando la planificación', `Proyecto: ${code(workspace)}`, '', 'Estoy guardando el spec final.')
}

function buildStarted(workspace) {
  return titled('🛠️', 'Build en marcha', `Proyecto: ${code(workspace)}`, '', 'Te aviso cuando termine.')
}

function buildStarting(workspace) {
  return titled('🛠️', 'Arrancando el build', `Proyecto: ${code(workspace)}`, '', 'Un momento y te confirmo la ejecución.')
}

function taskStarted(workspace, instruction) {
  return titled('➕', 'Tarea lanzada', `Proyecto: ${code(workspace)}`, '', escapeHtml(trimText(instruction, 220)), '', 'Me pongo con ello.')
}

function taskStarting(workspace, instruction) {
  return titled('➕', 'Preparando la tarea', `Proyecto: ${code(workspace)}`, '', escapeHtml(trimText(instruction, 220)))
}

function jobFinished(workspace, type, result) {
  return titled(
    '✅',
    type === 'add_task' ? 'Tarea completada' : 'Build completado',
    `Proyecto: ${code(workspace)}`,
    '',
    `Resultado: ${escapeHtml(trimText(result.result_summary || 'Sin resumen disponible.', 500))}`
  )
}

function jobFailed(workspace, type, result) {
  return titled(
    '⚠️',
    type === 'add_task' ? 'La tarea ha fallado' : 'El build ha fallado',
    `Proyecto: ${code(workspace)}`,
    '',
    `Resultado: ${escapeHtml(trimText(result.result_summary || 'No he recibido detalle adicional.', 500))}`
  )
}

function specPreview(workspace) {
  return titled('📄', `Spec de ${workspace}`, 'Te lo envío a continuación en formato legible.')
}

function deployStarted(workspace, domain) {
  return titled('🚀', 'Preparando despliegue', `Proyecto: ${code(workspace)}`, '', `Dominio: ${code(domain)}`, '', 'Estoy validando el proyecto y generando la configuración.')
}

function deployFinished(workspace, deployment) {
  return titled('✅', 'Despliegue listo', `Proyecto: ${code(workspace)}`, `URL: ${code(deployment.url)}`, '', 'Ya puedes abrirlo en el navegador.')
}

function deployStopped(workspace) {
  return titled('🛑', 'Despliegue detenido', `Proyecto: ${code(workspace)}`, '', 'La publicación ha quedado parada.')
}

function deployInfo(deployment) {
  if (!deployment) {
    return titled('📦', 'Sin despliegue activo', 'Todavía no hay ningún despliegue registrado para este proyecto.')
  }

  return titled('📦', 'Despliegue actual', `Dominio: ${code(deployment.domain)}`, `Estado: <b>${escapeHtml(deployment.status)}</b>`, `URL: ${code(deployment.url)}`)
}

function specChunks(spec) {
  const source = String(spec || '').trim()
  if (!source) {
    return ['<i>Todavía está vacío.</i>']
  }

  const lines = source.split('\n').map((line) => {
    const trimmed = line.trim()
    if (trimmed.startsWith('### ')) {
      return `<b>${escapeHtml(trimmed.slice(4))}</b>`
    }
    if (trimmed.startsWith('## ')) {
      return `<b>${escapeHtml(trimmed.slice(3))}</b>`
    }
    if (trimmed.startsWith('# ')) {
      return `<b>${escapeHtml(trimmed.slice(2))}</b>`
    }
    if (trimmed.startsWith('- ')) {
      return `• ${escapeHtml(trimmed.slice(2))}`
    }
    return escapeHtml(line)
  })

  const chunks = []
  let current = ''
  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line
    if (candidate.length > 3200) {
      if (current) chunks.push(current)
      current = line
    } else {
      current = candidate
    }
  }
  if (current) chunks.push(current)
  return chunks
}

module.exports = {
  workspaceRequired,
  helpMessage,
  startMessage,
  projectCreated,
  projectActivated,
  projectsList,
  statusMessage,
  planStarted,
  choiceSelected,
  planningInProgress,
  planCancelled,
  planFinished,
  planFinishing,
  buildStarted,
  buildStarting,
  taskStarted,
  taskStarting,
  jobFinished,
  jobFailed,
  readmeSummary,
  specPreview,
  deployStarted,
  deployFinished,
  deployStopped,
  deployInfo,
  specChunks,
  pinnedStatus
}
