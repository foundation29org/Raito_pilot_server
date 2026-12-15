'use strict'

const Patient = require('../models/patient')
const User = require('../models/user')
const Weight = require('../models/weight')
const Height = require('../models/height')
const crypt = require('../services/crypt')

// auth(roles) solo valida el token y el rol: no que el paciente de la URL sea del usuario.
// Un usuario con rol "User" solo puede tocar pacientes que ha creado el. Los demas roles
// (admin, investigador, clinico) siguen como antes: se controlan por sus propias rutas.
async function isAllowed (userId, patientId) {
	if (!patientId) return false
	if (await Patient.exists({ _id: patientId, createdBy: userId })) return true
	const user = await User.findById(userId).select('role').lean()
	return !!user && user.role !== 'User'
}

function ownsPatient (req, res, next) {
	let patientId
	try { patientId = crypt.decrypt(req.params.patientId) } catch (e) { return res.status(403).send({ message: 'Access denied.' }) }
	isAllowed(req.user, patientId)
		.then(ok => ok ? next() : res.status(403).send({ message: 'Access denied.' }))
		.catch(() => res.status(403).send({ message: 'Access denied.' }))
}

function ownsRecord (Model, param) {
	return async function (req, res, next) {
		try {
			const record = await Model.findById(req.params[param]).select('createdBy').lean()
			// si no existe, el controlador responde como siempre
			if (!record) return next()
			return (await isAllowed(req.user, String(record.createdBy))) ? next() : res.status(403).send({ message: 'Access denied.' })
		} catch (e) {
			return res.status(403).send({ message: 'Access denied.' })
		}
	}
}

module.exports = { ownsPatient, ownsWeight: ownsRecord(Weight, 'weightId'), ownsHeight: ownsRecord(Height, 'heightId'), isAllowed }
