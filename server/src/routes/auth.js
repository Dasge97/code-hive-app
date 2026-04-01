const express = require('express')
const config = require('../config')

const router = express.Router()

router.post('/login', (req, res) => {
  const { username, password } = req.body || {}

  if (username !== config.appUsername || password !== config.appPassword) {
    return res.status(401).json({
      error: 'invalid_credentials',
      message: 'Usuario o contrasena incorrectos.'
    })
  }

  req.session.user = { username }
  return res.json({ authenticated: true, user: req.session.user })
})

router.post('/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie(config.sessionCookieName)
    res.json({ authenticated: false })
  })
})

router.get('/me', (req, res) => {
  if (!req.session || !req.session.user) {
    return res.status(401).json({ authenticated: false })
  }

  return res.json({ authenticated: true, user: req.session.user })
})

module.exports = router
