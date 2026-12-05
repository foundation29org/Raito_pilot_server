'use strict'

// Límite simple por IP en memoria (sin dependencias). Suficiente para una instancia.
// Detrás de App Service la IP real viene en X-Forwarded-For (el primer valor).
function clientIp(req) {
	const xff = req.headers['x-forwarded-for']
	const first = xff ? String(xff).split(',')[0].trim() : ''
	return (first || req.ip || '').replace(/:\d+$/, '')
}

function limit(max, windowMs) {
	const hits = new Map()
	setInterval(() => {
		const now = Date.now()
		for (const [k, v] of hits) if (v.reset <= now) hits.delete(k)
	}, windowMs).unref()
	return function (req, res, next) {
		const now = Date.now()
		const ip = clientIp(req)
		let h = hits.get(ip)
		if (!h || h.reset <= now) { h = { n: 0, reset: now + windowMs }; hits.set(ip, h) }
		h.n++
		if (h.n > max) {
			res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)))
			return res.status(429).send({ message: 'Too many requests' })
		}
		next()
	}
}

module.exports = { limit }
