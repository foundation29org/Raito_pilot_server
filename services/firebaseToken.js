'use strict'

// Verifica un ID token de Firebase Auth (firma de Google, emisor, audiencia y caducidad).
// No necesita cuenta de servicio: las claves publicas de Firebase se descargan y se guardan en cache.

const jose = require('jose')

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

// Proyectos de Firebase admitidos, separados por comas (FIREBASE_PROJECT_IDS).
function getProjectIds() {
	return (process.env.FIREBASE_PROJECT_IDS || 'raito-343714')
		.split(',').map(s => s.trim()).filter(Boolean)
}

let remoteKeys = null
function getRemoteKeys() {
	if (!remoteKeys) remoteKeys = jose.createRemoteJWKSet(new URL(JWKS_URL))
	return remoteKeys
}

// Devuelve { uid, email, emailVerified, provider } o lanza un error si el token no es valido.
// `keys` solo se pasa en las pruebas.
async function verifyIdToken(idToken, keys) {
	if (typeof idToken !== 'string' || !idToken) throw new Error('missing token')
	const projectIds = getProjectIds()
	const { payload } = await jose.jwtVerify(idToken, keys || getRemoteKeys(), {
		algorithms: ['RS256'],
		audience: projectIds,
		clockTolerance: 30
	})
	if (!projectIds.some(id => payload.iss === 'https://securetoken.google.com/' + id && payload.aud === id)) {
		throw new Error('wrong issuer')
	}
	if (typeof payload.sub !== 'string' || !payload.sub) throw new Error('missing sub')
	if (typeof payload.email !== 'string' || !payload.email) throw new Error('missing email')
	return {
		uid: payload.sub,
		email: payload.email.trim().toLowerCase(),
		emailVerified: payload.email_verified === true,
		provider: (payload.firebase && payload.firebase.sign_in_provider) || null
	}
}

module.exports = { verifyIdToken }
