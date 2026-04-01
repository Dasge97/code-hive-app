const express = require('express')
const { request } = require('../services/codehiveClient')
const telegramClient = require('../services/telegramClient')
const { buildReadmeSummary } = require('../services/readmeService')
const { deployWorkspace, redeployWorkspace, stopDeployment, getDeployment } = require('../services/deploy/deployService')
const { deploymentsMap } = require('../services/deploy/deployStore')

const router = express.Router()

function asyncRoute(handler) {
  return async (req, res, next) => {
    try {
      await handler(req, res)
    } catch (error) {
      next(error)
    }
  }
}

router.get('/workspaces', asyncRoute(async (req, res) => {
  const payload = await request({ method: 'GET', url: '/workspaces' })
  const deploymentLookup = deploymentsMap()
  payload.workspaces = (payload.workspaces || []).map((workspace) => ({
    ...workspace,
    deployment: deploymentLookup[workspace.name] || null
  }))
  res.json(payload)
}))

router.post('/workspaces', asyncRoute(async (req, res) => {
  res.status(201).json(await request({ method: 'POST', url: '/workspace/create', data: { name: req.body.name } }))
}))

router.get('/workspaces/:name', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'GET', url: `/workspace/${encodeURIComponent(req.params.name)}` }))
}))

router.get('/workspaces/:name/spec', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'GET', url: `/workspace/${encodeURIComponent(req.params.name)}/spec` }))
}))

router.get('/workspaces/:name/readme', asyncRoute(async (req, res) => {
  const specPayload = await request({ method: 'GET', url: `/workspace/${encodeURIComponent(req.params.name)}/spec` })
  res.json(buildReadmeSummary(req.params.name, specPayload.spec || ''))
}))

router.post('/workspaces/:name/spec', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/spec`, data: { spec: req.body.spec } }))
}))

router.get('/workspaces/:name/jobs', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'GET', url: `/workspace/${encodeURIComponent(req.params.name)}/jobs` }))
}))

router.post('/workspaces/:name/run', asyncRoute(async (req, res) => {
  res.status(202).json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/run`, data: {} }))
}))

router.post('/workspaces/:name/task', asyncRoute(async (req, res) => {
  res.status(202).json(await request({
    method: 'POST',
    url: `/workspace/${encodeURIComponent(req.params.name)}/add`,
    data: { instruction: req.body.instruction },
    headers: req.body.idempotencyKey ? { 'Idempotency-Key': req.body.idempotencyKey } : undefined
  }))
}))

router.get('/workspaces/:name/deployment', asyncRoute(async (req, res) => {
  res.json({ deployment: getDeployment(req.params.name) })
}))

router.get('/workspaces/:name/deployment/credentials', asyncRoute(async (req, res) => {
  const deployment = getDeployment(req.params.name)
  res.json({ credentials: deployment?.generated_env || null })
}))

router.post('/workspaces/:name/deploy', asyncRoute(async (req, res) => {
  res.json(await deployWorkspace(req.params.name, req.body.domain))
}))

router.post('/workspaces/:name/redeploy', asyncRoute(async (req, res) => {
  res.json(await redeployWorkspace(req.params.name))
}))

router.post('/workspaces/:name/stop', asyncRoute(async (req, res) => {
  res.json({ deployment: await stopDeployment(req.params.name) })
}))

router.get('/workspaces/:name/plan/active', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'GET', url: `/workspace/${encodeURIComponent(req.params.name)}/plan/active` }))
}))

router.post('/workspaces/:name/plan/start', asyncRoute(async (req, res) => {
  res.status(201).json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/plan/start`, data: {} }))
}))

router.post('/workspaces/:name/plan/message', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/plan/message`, data: { message: req.body.message } }))
}))

router.post('/workspaces/:name/plan/finish', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/plan/finish`, data: {} }))
}))

router.post('/workspaces/:name/plan/cancel', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'POST', url: `/workspace/${encodeURIComponent(req.params.name)}/plan/cancel`, data: {} }))
}))

router.get('/jobs/:id/result', asyncRoute(async (req, res) => {
  res.json(await request({ method: 'GET', url: `/jobs/${encodeURIComponent(req.params.id)}/result` }))
}))

router.post('/telegram/set-webhook', asyncRoute(async (req, res) => {
  res.json(await telegramClient.setWebhook())
}))

module.exports = router
