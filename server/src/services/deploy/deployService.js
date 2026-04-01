const fs = require('fs')
const path = require('path')
const crypto = require('crypto')
const yaml = require('js-yaml')
const config = require('../../config')
const { run } = require('../../utils/shell')
const { getDeployment, saveDeployment, deploymentsDir } = require('./deployStore')

const TRAEFIK_DYNAMIC_DIR = process.env.TRAEFIK_DYNAMIC_DIR || '/home/codehive/infrastructure/traefik/dynamic'
const DEPLOY_HOST_RANGE_START = Number(process.env.DEPLOY_HOST_RANGE_START || 4100)
const DEPLOY_HOST_RANGE_END = Number(process.env.DEPLOY_HOST_RANGE_END || 4300)

function workspaceRoot(workspace) {
  return path.join(config.codehiveWorkspacesPath, workspace)
}

function repoPath(workspace) {
  return path.join(workspaceRoot(workspace), 'repo')
}

function specPath(workspace) {
  return path.join(workspaceRoot(workspace), 'spec.md')
}

function deploymentPath(workspace) {
  return path.join(deploymentsDir, workspace)
}

function slugify(input) {
  return String(input).toLowerCase().replace(/[^a-z0-9.-]/g, '-')
}

function imageName(workspace) {
  return `deployment-${slugify(workspace)}:latest`
}

function containerName(workspace) {
  return `deployment-${slugify(workspace)}`
}

function composeProjectName(workspace) {
  return `deployment_${slugify(workspace)}`
}

function assertWorkspaceExists(workspace) {
  const root = workspaceRoot(workspace)
  if (!fs.existsSync(root)) {
    const error = new Error('El workspace no existe.')
    error.statusCode = 404
    throw error
  }
}

function detectProjectType(workspace) {
  const repo = repoPath(workspace)
  if (fs.existsSync(path.join(repo, 'docker-compose.production.yml')) || fs.existsSync(path.join(repo, 'docker-compose.yml'))) {
    return 'compose-app'
  }
  if (fs.existsSync(path.join(repo, 'Dockerfile'))) {
    return 'dockerfile-app'
  }
  const hasPackageJson = fs.existsSync(path.join(repo, 'package.json'))
  const hasDist = fs.existsSync(path.join(repo, 'dist', 'index.html'))
  if (hasPackageJson && hasDist) return 'static-spa'
  if (hasPackageJson) return 'node-app'
  return 'unknown'
}

function readSpec(workspace) {
  if (!fs.existsSync(specPath(workspace))) return ''
  return fs.readFileSync(specPath(workspace), 'utf8')
}

function parseDeploymentConfig(workspace) {
  const spec = readSpec(workspace)
  const lines = spec.split('\n')
  const configValues = {}
  const services = []
  let inSection = false
  let currentSubsection = null

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (/^##\s+(Deployment|Despliegue)/i.test(line)) {
      inSection = true
      currentSubsection = null
      continue
    }
    if (inSection && /^##\s+/.test(line)) {
      break
    }
    if (!inSection) continue
    if (/^###\s+/i.test(line)) {
      currentSubsection = line.replace(/^###\s+/, '').trim().toLowerCase()
      continue
    }
    const normalized = line.replace(/^-\s*/, '')
    const match = normalized.match(/^([a-zA-Z0-9_]+)\s*:\s*(.+)$/)
    if (match) {
      configValues[match[1].toLowerCase()] = match[2].trim()
      continue
    }
    if (currentSubsection === 'services' && line.startsWith('- ')) {
      services.push(line.slice(2).trim())
    }
  }

  return {
    hasSection: inSection,
    mode: configValues.mode || 'single-container',
    publicService: configValues.public_service || configValues.publicservice || 'app',
    internalPort: Number(configValues.internal_port || configValues.port || 3000),
    healthcheckPath: configValues.healthcheck_path || configValues.health || '/health',
    services: services.length ? services : (configValues.services ? configValues.services.split(',').map((item) => item.trim()).filter(Boolean) : [])
  }
}

function deploymentConfigPath(workspace) {
  return path.join(deploymentPath(workspace), 'deployment.config.json')
}

function parseComposeServices(workdir) {
  const composeFilePath = fs.existsSync(path.join(workdir, 'docker-compose.production.yml'))
    ? path.join(workdir, 'docker-compose.production.yml')
    : path.join(workdir, 'docker-compose.yml')

  if (!fs.existsSync(composeFilePath)) {
    return { file: null, services: [] }
  }

  const parsed = yaml.load(fs.readFileSync(composeFilePath, 'utf8')) || {}
  return {
    file: composeFilePath,
    services: Object.keys(parsed.services || {})
  }
}

function validateComposeExposure(workdir, deployConfig) {
  const compose = parseComposeServices(workdir)
  if (!compose.file) {
    const error = new Error('No se ha encontrado docker-compose para el deployment multi-container.')
    error.statusCode = 400
    throw error
  }

  if (!compose.services.includes(deployConfig.publicService)) {
    const error = new Error(`El servicio público '${deployConfig.publicService}' no existe en el docker-compose del proyecto.`)
    error.statusCode = 400
    throw error
  }

  const missing = deployConfig.services.filter((service) => !compose.services.includes(service))
  if (missing.length > 0) {
    const error = new Error(`Faltan servicios declarados en el spec dentro del docker-compose: ${missing.join(', ')}`)
    error.statusCode = 400
    throw error
  }

  return compose
}

function validateDeploymentConfig(projectType, deployConfig) {
  if (!deployConfig.hasSection) {
    const error = new Error('El spec no incluye una seccion de Deployment/Despliegue.')
    error.statusCode = 400
    throw error
  }

  if (!['single-container', 'multi-container'].includes(deployConfig.mode)) {
    const error = new Error('El spec tiene un `mode` de deployment invalido. Usa single-container o multi-container.')
    error.statusCode = 400
    throw error
  }

  if (!deployConfig.publicService) {
    const error = new Error('Falta `public_service` en la configuracion de deployment del spec.')
    error.statusCode = 400
    throw error
  }

  if (!deployConfig.internalPort || Number.isNaN(deployConfig.internalPort)) {
    const error = new Error('Falta `internal_port` valido en la configuracion de deployment del spec.')
    error.statusCode = 400
    throw error
  }

  if (!deployConfig.healthcheckPath) {
    const error = new Error('Falta `healthcheck_path` en la configuracion de deployment del spec.')
    error.statusCode = 400
    throw error
  }

  if (deployConfig.mode === 'multi-container' && projectType !== 'compose-app') {
    const error = new Error('El spec pide multi-container, pero el repo no incluye docker-compose.')
    error.statusCode = 400
    throw error
  }

  if (deployConfig.mode === 'multi-container' && deployConfig.services.length === 0) {
    const error = new Error('El spec indica multi-container pero no lista los servicios del deployment.')
    error.statusCode = 400
    throw error
  }
}

function parseEnvExampleKeys(repo) {
  const envExamplePath = path.join(repo, '.env.example')
  if (!fs.existsSync(envExamplePath)) {
    fs.writeFileSync(envExamplePath, '# Variables de entorno de ejemplo\n', 'utf8')
    return []
  }

  return fs.readFileSync(envExamplePath, 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
    .map((line) => line.split('=')[0].trim())
    .filter(Boolean)
}

function secureValueForKey(key) {
  if (/(SECRET|KEY|TOKEN|PASSWORD|SESSION|APP_KEY|ENCRYPTION|JWT)/i.test(key)) {
    return crypto.randomBytes(24).toString('base64url')
  }
  return ''
}

function ensureEnvFiles(workspace, targetDir) {
  const repo = repoPath(workspace)
  const keys = parseEnvExampleKeys(repo)
  const envPath = path.join(targetDir, '.env')
  const generated = {}
  for (const key of keys) {
    generated[key] = secureValueForKey(key)
  }
  const lines = keys.map((key) => `${key}=${generated[key]}`)
  fs.writeFileSync(envPath, `${lines.join('\n')}\n`, 'utf8')
  return { envPath, keys, values: generated }
}

function writeDeploymentConfigArtifact(workspace, workdir, deployConfig, projectType, generatedEnv, hostPort, domain) {
  const artifact = {
    workspace,
    project_type: projectType,
    deploy_mode: deployConfig.mode,
    public_service: deployConfig.publicService,
    internal_port: deployConfig.internalPort,
    healthcheck_path: deployConfig.healthcheckPath,
    services: deployConfig.services,
    host_port: hostPort,
    domain,
    generated_env_keys: Object.keys(generatedEnv.values || {}),
    generated_at: new Date().toISOString()
  }
  fs.writeFileSync(deploymentConfigPath(workspace), `${JSON.stringify(artifact, null, 2)}\n`, 'utf8')
  fs.writeFileSync(path.join(workdir, 'deployment.config.json'), `${JSON.stringify(artifact, null, 2)}\n`, 'utf8')
  return artifact
}

function nextFreePort() {
  const all = require('./deployStore').listDeployments()
  const used = new Set(all.map((item) => item.host_port))
  for (let port = DEPLOY_HOST_RANGE_START; port <= DEPLOY_HOST_RANGE_END; port += 1) {
    if (!used.has(port)) return port
  }
  throw new Error('No quedan puertos libres para deployments.')
}

function writeTraefikConfig(workspace, domain, hostPort) {
  const filePath = path.join(TRAEFIK_DYNAMIC_DIR, `deployment-${slugify(workspace)}.yml`)
  fs.writeFileSync(filePath, [
    'http:',
    '  routers:',
    `    deploy-${slugify(workspace)}:`,
    `      rule: Host(\`${domain}\`)`,
    '      entryPoints:',
    '        - websecure',
    '      tls:',
    '        certResolver: letsencrypt',
    `      service: deploy-${slugify(workspace)}`,
    '',
    '  services:',
    `    deploy-${slugify(workspace)}:`,
    '      loadBalancer:',
    '        servers:',
    `          - url: http://127.0.0.1:${hostPort}`
  ].join('\n') + '\n', 'utf8')
  return filePath
}

function removeTraefikConfig(workspace) {
  const filePath = path.join(TRAEFIK_DYNAMIC_DIR, `deployment-${slugify(workspace)}.yml`)
  fs.rmSync(filePath, { force: true })
}

function copyRepo(workspace) {
  const source = repoPath(workspace)
  const target = path.join(deploymentPath(workspace), 'workspace')
  fs.rmSync(target, { recursive: true, force: true })
  fs.mkdirSync(target, { recursive: true })
  fs.cpSync(source, target, { recursive: true })
  return target
}

function writeStaticServer(workdir, internalPort) {
  const serverPath = path.join(workdir, 'server.js')
  fs.writeFileSync(serverPath, [
    'const http = require("http")',
    'const fs = require("fs")',
    'const path = require("path")',
    'const root = path.join(__dirname, "dist")',
    'const mime = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".ico": "image/x-icon" }',
    'http.createServer((req, res) => {',
    '  const requestPath = decodeURIComponent((req.url || "/").split("?")[0])',
    '  let filePath = path.join(root, requestPath === "/" ? "/index.html" : requestPath)',
    '  if (!filePath.startsWith(root)) { res.writeHead(403); return res.end("Forbidden") }',
    '  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) { filePath = path.join(root, "index.html") }',
    '  const ext = path.extname(filePath).toLowerCase()',
    '  res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" })',
    '  fs.createReadStream(filePath).pipe(res)',
    `}).listen(${internalPort}, "0.0.0.0")`
  ].join('\n') + '\n', 'utf8')
}

function writeGeneratedDockerfile(workdir, internalPort) {
  const dockerfilePath = path.join(workdir, 'Dockerfile.generated')
  fs.writeFileSync(dockerfilePath, [
    'FROM node:22-bookworm-slim',
    'WORKDIR /app',
    'COPY package*.json ./',
    'RUN npm install --omit=dev',
    'COPY . .',
    'RUN node -e "const pkg=require(\'./package.json\'); process.exit(pkg.scripts && pkg.scripts.build ? 0 : 1)" && npm run build || true',
    `EXPOSE ${internalPort}`,
    `HEALTHCHECK --interval=30s --timeout=5s --retries=3 CMD node -e "fetch('http://127.0.0.1:${internalPort}/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"`,
    'CMD ["npm", "start"]'
  ].join('\n') + '\n', 'utf8')
  return dockerfilePath
}

function writeComposeOverride(workdir, publicService, hostPort, internalPort) {
  const overridePath = path.join(workdir, 'docker-compose.override.generated.yml')
  fs.writeFileSync(overridePath, [
    'services:',
    `  ${publicService}:`,
    '    ports:',
    `      - "127.0.0.1:${hostPort}:${internalPort}"`
  ].join('\n') + '\n', 'utf8')
  return overridePath
}

async function runSingleContainerDeployment(workspace, workdir, hostPort, deployConfig, projectType) {
  const dockerfile = projectType === 'dockerfile-app'
    ? 'Dockerfile'
    : projectType === 'node-app'
      ? path.basename(writeGeneratedDockerfile(workdir, deployConfig.internalPort))
      : null

  if (projectType === 'static-spa') {
    writeStaticServer(workdir, deployConfig.internalPort)
    await run('docker', ['rm', '-f', containerName(workspace)], { cwd: workdir }).catch(() => null)
    await run('docker', [
      'run', '-d',
      '--name', containerName(workspace),
      '--restart', 'unless-stopped',
      '-p', `127.0.0.1:${hostPort}:${deployConfig.internalPort}`,
      '-v', `${path.join(workdir, 'dist')}:/srv/dist:ro`,
      '-v', `${path.join(workdir, 'server.js')}:/srv/server.js:ro`,
      'codehive-app:latest',
      'node', '/srv/server.js'
    ], { cwd: workdir })
    return
  }

  if (!dockerfile) {
    throw new Error('No he podido preparar un despliegue single-container para este proyecto.')
  }

  await run('docker', ['build', '-t', imageName(workspace), '-f', dockerfile, '.'], { cwd: workdir })
  await run('docker', ['rm', '-f', containerName(workspace)], { cwd: workdir }).catch(() => null)
  await run('docker', [
    'run', '-d',
    '--name', containerName(workspace),
    '--restart', 'unless-stopped',
    '--env-file', path.join(workdir, '.env'),
    '-p', `127.0.0.1:${hostPort}:${deployConfig.internalPort}`,
    imageName(workspace)
  ], { cwd: workdir })
}

async function runComposeDeployment(workspace, workdir, hostPort, deployConfig) {
  validateComposeExposure(workdir, deployConfig)
  const composeFile = fs.existsSync(path.join(workdir, 'docker-compose.production.yml'))
    ? 'docker-compose.production.yml'
    : 'docker-compose.yml'
  const overrideFile = path.basename(writeComposeOverride(workdir, deployConfig.publicService, hostPort, deployConfig.internalPort))
  await run('docker-compose', ['-p', composeProjectName(workspace), '-f', composeFile, '-f', overrideFile, 'down'], { cwd: workdir }).catch(() => null)
  await run('docker-compose', ['-p', composeProjectName(workspace), '-f', composeFile, '-f', overrideFile, 'up', '-d', '--build'], { cwd: workdir })
}

async function stopDeployment(workspace) {
  const deployment = getDeployment(workspace)
  if (!deployment) {
    return null
  }

  const workdir = path.join(deployment.deployment_path, 'workspace')
  if (deployment.type === 'compose-app') {
    const composeFile = fs.existsSync(path.join(workdir, 'docker-compose.production.yml')) ? 'docker-compose.production.yml' : 'docker-compose.yml'
    const overrideFile = 'docker-compose.override.generated.yml'
    await run('docker-compose', ['-p', composeProjectName(workspace), '-f', composeFile, '-f', overrideFile, 'down'], { cwd: workdir }).catch(() => null)
  } else {
    await run('docker', ['rm', '-f', deployment.container_name || containerName(workspace)]).catch(() => null)
  }

  removeTraefikConfig(workspace)
  return saveDeployment(workspace, { ...deployment, status: 'stopped' })
}

async function deployWorkspace(workspace, domain) {
  assertWorkspaceExists(workspace)
  const projectType = detectProjectType(workspace)
  if (projectType === 'unknown') {
    const error = new Error('No he detectado una estructura desplegable en el repo.')
    error.statusCode = 400
    throw error
  }

  const deployConfig = parseDeploymentConfig(workspace)
  validateDeploymentConfig(projectType, deployConfig)
  const existing = getDeployment(workspace)
  const hostPort = existing?.host_port || nextFreePort()
  const cleanDomain = slugify(domain)
  const base = deploymentPath(workspace)
  fs.mkdirSync(base, { recursive: true })
  const workdir = copyRepo(workspace)
  const generatedEnv = ensureEnvFiles(workspace, workdir)
  const artifact = writeDeploymentConfigArtifact(workspace, workdir, deployConfig, projectType, generatedEnv, hostPort, cleanDomain)
  writeTraefikConfig(workspace, cleanDomain, hostPort)

  if (deployConfig.mode === 'multi-container') {
    await runComposeDeployment(workspace, workdir, hostPort, deployConfig)
  } else {
    await runSingleContainerDeployment(workspace, workdir, hostPort, deployConfig, projectType)
  }

  return saveDeployment(workspace, {
    workspace,
    type: projectType,
    deploy_mode: deployConfig.mode,
    domain: cleanDomain,
    url: `https://${cleanDomain}`,
    host_port: hostPort,
    image_name: projectType === 'static-spa' ? 'codehive-app:latest' : imageName(workspace),
    container_name: projectType === 'compose-app' ? composeProjectName(workspace) : containerName(workspace),
    status: 'live',
    deployment_path: base,
    generated_env: generatedEnv.values,
    deployment_config: artifact,
    public_service: deployConfig.publicService,
    internal_port: deployConfig.internalPort,
    healthcheck_path: deployConfig.healthcheckPath,
    services: deployConfig.services
  })
}

async function redeployWorkspace(workspace) {
  const deployment = getDeployment(workspace)
  if (!deployment) {
    const error = new Error('No hay un deployment previo para este proyecto.')
    error.statusCode = 404
    throw error
  }
  return deployWorkspace(workspace, deployment.domain)
}

module.exports = {
  deployWorkspace,
  redeployWorkspace,
  stopDeployment,
  getDeployment,
  ensureEnvFiles,
  parseDeploymentConfig,
  validateDeploymentConfig
}
