const axios = require('axios')
const config = require('../config')

const client = axios.create({
  baseURL: config.codehiveApiBaseUrl,
  timeout: 300000,
  headers: {
    Authorization: `Bearer ${config.codehiveApiKey}`,
    'Content-Type': 'application/json'
  }
})

function mapError(error) {
  if (error.response) {
    const mapped = new Error(
      error.response.data && error.response.data.message
        ? error.response.data.message
        : 'La API de CodeHive ha respondido con error.'
    )
    mapped.statusCode = error.response.status
    mapped.payload = error.response.data
    return mapped
  }

  const mapped = new Error('No se ha podido conectar con CodeHive API.')
  mapped.statusCode = 502
  mapped.payload = { error: 'codehive_unreachable', message: mapped.message }
  return mapped
}

async function request(options) {
  try {
    const response = await client.request(options)
    return response.data
  } catch (error) {
    throw mapError(error)
  }
}

module.exports = {
  request
}
