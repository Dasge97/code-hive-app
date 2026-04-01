function cleanLine(line) {
  return String(line || '').trim()
}

function extractSection(spec, heading) {
  const lines = String(spec || '').split('\n')
  const targets = [`## ${heading}`, `### ${heading}`]
  const start = lines.findIndex((line) => targets.includes(cleanLine(line)))
  if (start === -1) return ''

  const collected = []
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^##\s+|^###\s+/.test(cleanLine(line))) {
      break
    }
    collected.push(line)
  }

  return collected.join('\n').trim()
}

function firstNonEmpty(spec) {
  return String(spec || '')
    .split('\n')
    .map(cleanLine)
    .find(Boolean) || ''
}

function listItems(section, limit = 5) {
  return String(section || '')
    .split('\n')
    .map(cleanLine)
    .filter((line) => line.startsWith('- '))
    .map((line) => line.slice(2).trim())
    .slice(0, limit)
}

function paragraph(section) {
  return String(section || '')
    .split('\n')
    .map(cleanLine)
    .filter(Boolean)
    .filter((line) => !line.startsWith('- '))
    .join(' ')
    .trim()
}

function buildReadmeSummary(workspaceName, spec) {
  const titleSection = paragraph(extractSection(spec, 'Titulo'))
  const titleLine = titleSection || firstNonEmpty(spec).replace(/^#\s+/, '') || workspaceName
  const summary = paragraph(extractSection(spec, 'Resumen'))
  const objective = paragraph(extractSection(spec, 'Objetivo'))
  const included = listItems(extractSection(spec, 'Funciones incluidas'))
  const excluded = listItems(extractSection(spec, 'Funciones excluidas de esta version'), 4)

  return {
    workspace: workspaceName,
    title: titleLine,
    summary: summary || objective || 'Sin resumen disponible todavía.',
    objective: objective || null,
    includes: included,
    excludes: excluded,
    text: [
      `# ${titleLine}`,
      '',
      summary || objective || 'Sin resumen disponible todavía.',
      objective && objective !== summary ? `\nObjetivo: ${objective}` : '',
      included.length ? `\nIncluye:\n${included.map((item) => `- ${item}`).join('\n')}` : '',
      excluded.length ? `\nNo incluye por ahora:\n${excluded.map((item) => `- ${item}`).join('\n')}` : ''
    ].filter(Boolean).join('\n')
  }
}

module.exports = {
  buildReadmeSummary
}
