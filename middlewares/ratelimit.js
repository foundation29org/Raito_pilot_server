'use strict'

const net = require('net')
const rateLimit = require('express-rate-limit')
const { ipKeyGenerator } = require('express-rate-limit')

// App Service añade al final de X-Forwarded-For la dirección real, con puerto. Los valores
// anteriores los puede escribir quien llama, así que no se usan.
function clientIp (req) {
	const last = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim()
	const ipv6 = /^\[([^\]]+)\](?::\d+)?$/.exec(last)
	const address = ipv6 ? ipv6[1] : (net.isIP(last) ? last : last.replace(/:\d+$/, ''))
	return net.isIP(address) ? address : (req.ip || '')
}

const clientKey = (req) => ipKeyGenerator(clientIp(req))

// Límite por dirección, en memoria. Suficiente para una instancia.
function limit (max, windowMs) {
	return rateLimit({
		windowMs,
		max,
		standardHeaders: true,
		legacyHeaders: false,
		message: { message: 'Too many requests' },
		keyGenerator: clientKey
	})
}

module.exports = { limit, clientIp, clientKey }
