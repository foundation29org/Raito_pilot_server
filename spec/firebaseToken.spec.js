'use strict'

// Pruebas del verificador de ID tokens de Firebase con claves generadas en la propia prueba (sin red).

const jose = require('jose')
const { verifyIdToken } = require('../services/firebaseToken')

describe('firebaseToken.verifyIdToken', () => {
	const PROJECT = 'raito-343714'
	let privateKey, keys, otherPrivateKey

	beforeAll(async () => {
		delete process.env.FIREBASE_PROJECT_IDS
		const pair = await jose.generateKeyPair('RS256')
		privateKey = pair.privateKey
		const jwk = await jose.exportJWK(pair.publicKey)
		jwk.kid = 'k1'; jwk.alg = 'RS256'; jwk.use = 'sig'
		keys = jose.createLocalJWKSet({ keys: [jwk] })
		otherPrivateKey = (await jose.generateKeyPair('RS256')).privateKey
	})

	function sign(claims, opts = {}) {
		const jwt = new jose.SignJWT(Object.assign({
			email: 'Persona@Example.org', email_verified: true, firebase: { sign_in_provider: 'password' }
		}, claims))
			.setProtectedHeader({ alg: 'RS256', kid: 'k1' })
			.setSubject(opts.sub === undefined ? 'uid123' : opts.sub)
			.setIssuer(opts.iss || 'https://securetoken.google.com/' + PROJECT)
			.setAudience(opts.aud || PROJECT)
			.setIssuedAt()
			.setExpirationTime(opts.exp || '1h')
		return jwt.sign(opts.key || privateKey)
	}

	async function rejected(tokenPromise) {
		try { await verifyIdToken(await tokenPromise, keys); return false } catch (e) { return true }
	}

	it('accepts a valid token and normalises the email', async () => {
		const id = await verifyIdToken(await sign({}), keys)
		expect(id).toEqual({ uid: 'uid123', email: 'persona@example.org', emailVerified: true, provider: 'password' })
	})

	it('reports an unverified email', async () => {
		const id = await verifyIdToken(await sign({ email_verified: false }), keys)
		expect(id.emailVerified).toBe(false)
	})

	it('rejects a token signed with another key', async () => {
		expect(await rejected(sign({}, { key: otherPrivateKey }))).toBe(true)
	})

	it('rejects a token of another Firebase project', async () => {
		expect(await rejected(sign({}, { aud: 'otro-proyecto', iss: 'https://securetoken.google.com/otro-proyecto' }))).toBe(true)
		expect(await rejected(sign({}, { iss: 'https://securetoken.google.com/otro-proyecto' }))).toBe(true)
	})

	it('rejects an expired token', async () => {
		expect(await rejected(sign({}, { exp: Math.floor(Date.now() / 1000) - 3600 }))).toBe(true)
	})

	it('rejects a token without email, an unsigned token and garbage', async () => {
		expect(await rejected(sign({ email: undefined }))).toBe(true)
		const unsigned = new jose.UnsecuredJWT({ email: 'a@b.c', sub: 'x' }).setIssuer('https://securetoken.google.com/' + PROJECT).setAudience(PROJECT).encode()
		expect(await rejected(Promise.resolve(unsigned))).toBe(true)
		expect(await rejected(Promise.resolve('no-es-un-token'))).toBe(true)
		expect(await rejected(Promise.resolve(undefined))).toBe(true)
	})

	it('accepts a second project listed in FIREBASE_PROJECT_IDS', async () => {
		process.env.FIREBASE_PROJECT_IDS = PROJECT + ', otro-proyecto'
		const id = await verifyIdToken(await sign({}, { aud: 'otro-proyecto', iss: 'https://securetoken.google.com/otro-proyecto' }), keys)
		expect(id.uid).toBe('uid123')
		delete process.env.FIREBASE_PROJECT_IDS
	})
})
