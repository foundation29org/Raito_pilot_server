const express = require('express')
const { limit, clientIp } = require('../middlewares/ratelimit')

describe('rate limit', () => {
	let server, base

	beforeEach((done) => {
		const app = express()
		app.get('/x', limit(3, 60 * 1000), (req, res) => res.send('ok'))
		server = app.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; done() })
	})
	afterEach((done) => server.close(done))

	const get = async (forwarded) => (await fetch(base + '/x', { headers: { 'x-forwarded-for': forwarded } })).status

	it('limits an address although its port and the spoofed values change', async () => {
		const codes = []
		for (let i = 0; i < 5; i++) codes.push(await get(`203.0.113.${i}, 81.0.0.1:${5000 + i}`))
		expect(codes).toEqual([200, 200, 200, 429, 429])
		expect(await get('81.0.0.2:5000')).toBe(200)
	})

	it('reads IPv4 and IPv6, and falls back to the connection', () => {
		const ip = (value) => clientIp({ headers: { 'x-forwarded-for': value }, ip: '10.0.0.1' })
		expect(ip('81.0.0.1:443')).toBe('81.0.0.1')
		expect(ip('[2001:db8::1]:443')).toBe('2001:db8::1')
		expect(ip('2001:db8::1')).toBe('2001:db8::1')
		expect(ip('unknown')).toBe('10.0.0.1')
		expect(ip(undefined)).toBe('10.0.0.1')
	})
})
