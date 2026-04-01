module.exports = function authRequired(req, res, next) {
  if (!req.session || !req.session.user) {
    return res.status(401).json({
      error: 'unauthorized',
      message: 'Debes iniciar sesion.'
    })
  }

  return next()
}
