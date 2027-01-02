'use strict'

const Patient = require('../models/patient')
const User = require('../models/user')
const Group = require('../models/group')
const Weight = require('../models/weight')
const Height = require('../models/height')
const Seizures = require('../models/seizures')
const Feel = require('../models/feel')
const Appointments = require('../models/appointments')
const Document = require('../models/document')
const Medication = require('../models/medication')
const Phenotype = require('../models/phenotype')
const PhenotypeHistory = require('../models/phenotype-history')
const Inmunodeficiencies = require('../models/inmunodeficiencies')
const crypt = require('../services/crypt')

// auth(roles) solo valida el token y el rol: no que el paciente de la URL sea del usuario.
// Un usuario con rol "User" solo puede tocar pacientes que ha creado el. Un "Admin", un investigador
// y un clinico, los de su grupo. Solo "SuperAdmin" llega a todos.
async function isAllowed (userId, patientId) {
	if (!patientId) return false
	if (await Patient.exists({ _id: patientId, createdBy: userId })) return true
	const user = await User.findById(userId).select('role group').lean()
	if (!user || user.role === 'User') return false
	if (user.role === 'SuperAdmin') return true
	const patient = await Patient.findById(patientId).select('group').lean()
	return !!patient && isOwnGroup(user, patient.group)
}

// La cuenta puede tener guardado el identificador del grupo o su nombre.
async function isOwnGroup (user, groupId) {
	if (!groupId || !user.group || user.group === 'None') return false
	if (String(user.group) === String(groupId)) return true
	const group = await Group.findById(groupId).select('name').lean()
	return !!group && !!group.name && group.name === user.group
}

// :groupId debe ser el grupo de quien administra. Los identificadores de grupo son publicos.
async function ownsGroup (req, res, next) {
	try {
		const user = await User.findById(req.user).select('role group').lean()
		if (user && (user.role === 'SuperAdmin' || (user.role === 'Admin' && await isOwnGroup(user, req.params.groupId)))) return next()
	} catch (e) { /* sin permiso */ }
	return res.status(403).send({ message: 'Access denied.' })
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
			// los controladores guardan el cuerpo tal cual: el registro no puede cambiar de paciente
			if (req.body) delete req.body.createdBy
			// si no existe, el controlador responde como siempre
			if (!record) return next()
			return (await isAllowed(req.user, String(record.createdBy))) ? next() : res.status(403).send({ message: 'Access denied.' })
		} catch (e) {
			return res.status(403).send({ message: 'Access denied.' })
		}
	}
}

// Parametros compuestos "<a>-code-<b>": una parte es un paciente cifrado y otra un id de registro.
// patientPart / medicationPart son la posicion de cada uno (null si no viene).
function ownsCompound (param, patientPart, medicationPart) {
	return async function (req, res, next) {
		try {
			const parts = String(req.params[param]).split('-code-')
			if (patientPart !== null) {
				const patientId = crypt.decrypt(parts[patientPart])
				if (!(await isAllowed(req.user, patientId))) return res.status(403).send({ message: 'Access denied.' })
			}
			if (medicationPart !== null) {
				const record = await Medication.findById(parts[medicationPart]).select('createdBy').lean()
				if (record && !(await isAllowed(req.user, String(record.createdBy)))) return res.status(403).send({ message: 'Access denied.' })
			}
			return next()
		} catch (e) {
			return res.status(403).send({ message: 'Access denied.' })
		}
	}
}

// :userId debe ser el propio usuario (cifrado o no, segun la ruta). Solo SuperAdmin puede tocar la cuenta de otra persona.
async function ownsUser (req, res, next) {
	try {
		const raw = String(req.params.userId)
		let decrypted = null
		try { decrypted = crypt.decrypt(raw) } catch (e) { /* algunas rutas pasan el id sin cifrar */ }
		if (String(req.user) === raw || String(req.user) === String(decrypted)) return next()
		const user = await User.findById(req.user).select('role').lean()
		if (user && user.role === 'SuperAdmin') return next()
		return res.status(403).send({ message: 'Access denied.' })
	} catch (e) {
		return res.status(403).send({ message: 'Access denied.' })
	}
}

module.exports = {
	ownsPatient,
	ownsUser,
	ownsGroup,
	ownsWeight: ownsRecord(Weight, 'weightId'),
	ownsHeight: ownsRecord(Height, 'heightId'),
	ownsSeizure: ownsRecord(Seizures, 'seizureId'),
	ownsFeel: ownsRecord(Feel, 'feelId'),
	ownsAppointment: ownsRecord(Appointments, 'appointmentId'),
	ownsDocument: ownsRecord(Document, 'documentId'),
	ownsMedication: ownsRecord(Medication, 'medicationId'),
	ownsPhenotype: ownsRecord(Phenotype, 'phenotypeId'),
	ownsPhenotypeHistory: ownsRecord(PhenotypeHistory, 'phenotypeId'),
	ownsInmuno: ownsRecord(Inmunodeficiencies, 'inmunoId'),
	ownsDrugAndPatient: ownsCompound('drugNameAndPatient', 1, null),
	ownsPatientAndMedication: ownsCompound('PatientIdAndMedicationId', 0, 1),
	ownsMedicationAndPatient: ownsCompound('medicationIdAndPatient', null, 0),
	isAllowed
}
