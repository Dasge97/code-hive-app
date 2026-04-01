const fs = require('fs')
const path = require('path')
const config = require('../../config')

const deploymentsDir = path.join(config.appDataPath, 'deployments')
const deploymentsFile = path.join(deploymentsDir, 'deployments.json')

function ensureDir() {
  fs.mkdirSync(deploymentsDir, { recursive: true })
}

function readAll() {
  ensureDir()
  if (!fs.existsSync(deploymentsFile)) {
    return {}
  }
  try {
    return JSON.parse(fs.readFileSync(deploymentsFile, 'utf8'))
  } catch (error) {
    return {}
  }
}

function writeAll(data) {
  ensureDir()
  fs.writeFileSync(deploymentsFile, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
}

function getDeployment(workspace) {
  const all = readAll()
  return all[workspace] || null
}

function saveDeployment(workspace, deployment) {
  const all = readAll()
  all[workspace] = { ...deployment, updated_at: new Date().toISOString() }
  writeAll(all)
  return all[workspace]
}

function listDeployments() {
  return Object.values(readAll())
}

function deploymentsMap() {
  return readAll()
}

module.exports = {
  deploymentsDir,
  getDeployment,
  saveDeployment,
  listDeployments,
  deploymentsMap,
  ensureDir
}
