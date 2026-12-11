// functions for each call of the api on user. Use the user model

'use strict'

// add the user model
const User = require('../../models/user')
const Patient = require('../../models/patient')
const Support = require('../../models/support')
const serviceAuth = require('../../services/auth')
const serviceEmail = require('../../services/email')
const crypt = require('../../services/crypt')
const consent = require('../../services/consent')
const f29azureService = require("../../services/f29azure")
const jose = require('jose')
const crypto = require('crypto')
const firebaseToken = require('../../services/firebaseToken')

async function signWith(req, res) {
	// La identidad sale del ID token de Firebase, verificado aqui; el correo, la clave y el
	// proveedor que mande el cliente no se usan. Sin token valido no se entra ni se crea cuenta.
	if (typeof req.body.idToken !== 'string' || !req.body.idToken) {
		return res.status(400).send({ message: 'Login failed' })
	}
	let identity
	try {
		identity = await firebaseToken.verifyIdToken(req.body.idToken)
	} catch (err) {
		console.error('[user] signWith token rejected:', err && (err.code || err.message))
		return res.status(401).send({ message: 'Login failed' })
	}
	// El cliente solo llama con el correo verificado; se exige tambien aqui.
	if (!identity.emailVerified) {
		return res.status(401).send({ message: 'Login failed' })
	}
	req.body.email = identity.email
	req.body.password = crypto.createHash('sha512').update(identity.uid).digest('hex')
	req.body.provider = identity.provider
	req.body.emailVerified = true
	User.getAuthenticated(req.body.email, req.body.password, async function (err, user, reason) {
		if (err) return res.status(500).send({ message: err })

		// login was successful if we have a user
		if (user) {
			try {
				const patient = await Patient.findOne({"createdBy": user._id});
				if(patient){
					return res.status(200).send({
						message: 'You have successfully logged in',
						token: serviceAuth.createToken(user),
						lang: user.lang
					})
				}else{
					trySavePatient(user, req, res)
				}
			} catch (err) {
				console.error('[user]', err && err.message)
				return res.status(500).send({
					message: 'Fail login 2'
				})
			}
			/*return res.status(200).send({
				message: 'You have successfully logged in',
				token: serviceAuth.createToken(user),
				lang: user.lang
			})*/
		} else {
			// Solo se crea la cuenta si no existe. Con la clave incorrecta, bloqueada o con demasiados
			// intentos, se rechaza: antes, si el correo existia, se daba el token igualmente.
			if (reason !== User.failedLogin.NOT_FOUND) {
				return res.status(401).send({ message: 'Login failed' })
			}
			req.body.email = (req.body.email).toLowerCase();
			let randomstring = Math.random().toString(36).slice(-12);
			const user = new User({
				email: req.body.email,
				password: req.body.password,
				userName: req.body.userName,
				lastName: req.body.lastName,
				confirmationCode: randomstring,
				lang: req.body.lang,
				provider: req.body.provider,
				emailVerified: req.body.emailVerified,
				platform: 'Raito'
			})
			
			try {
				const user2 = await User.findOne({ 'email': req.body.email });
				if (!user2) {
					const userSaved = await user.save();
					if(userSaved){
						trySavePatient(userSaved, req, res)
					}else{
						return res.status(500).send({ message: `Error creating the user: ${err}` })
					}
				} else {
					return res.status(401).send({ message: 'Login failed' })
				}
			} catch (err) {
				console.error('[user]', err && err.message);
				return res.status(500).send({ message: `Error creating the user: ${err}` })
			}
		}

	})
}

async function trySavePatient(userSaved, req, res){
	var userId = userSaved._id.toString();
	var data3 = await savePatient(userId, req);
	if(data3){
		return res.status(200).send({
			message: 'You have successfully logged in',
			token: serviceAuth.createToken(userSaved),
			lang: userSaved.lang
		})
	}else{
		trySavePatient(userSaved, req, res)
	}
}

function savePatient(userId, req) {
	return new Promise(async function (resolve, reject) {
		console.log('intentar crear patient')
	let patient = new Patient()
	patient.patientName = ''
	patient.surname = ''
	patient.birthDate = req.body.birthDate
	patient.citybirth = req.body.citybirth
	patient.provincebirth = req.body.provincebirth
	patient.countrybirth = req.body.countrybirth
	patient.street = req.body.street
	patient.postalCode = req.body.postalCode
	patient.city = req.body.city
	patient.province = req.body.province
	patient.country = req.body.country
	patient.phone1 = req.body.phone1
	patient.phone2 = req.body.phone2
	patient.gender = req.body.gender
	patient.siblings = req.body.siblings
	patient.parents = req.body.parents
	patient.relationship = req.body.relationship
	patient.previousDiagnosis = req.body.previousDiagnosis
	patient.avatar = req.body.avatar
	patient.createdBy = userId
	if (req.body.avatar == undefined) {
		if (patient.gender != undefined) {
			if (patient.gender == 'male') {
				patient.avatar = 'boy-0'
			} else if (patient.gender == 'female') {
				patient.avatar = 'girl-0'
			}
		}
	}
	try {
		const patientStored = await patient.save();
		if(patientStored){
			var id = patientStored._id.toString();
			var idencrypt = crypt.encrypt(id);
			let containerName = (idencrypt).substr(1);
			var result = await f29azureService.createContainers(containerName);
			if (result) {
				resolve(true)
			} else {
				const patientToDelete = await Patient.findById(patientStored._id);
				if (patientToDelete) {
					await patientToDelete.deleteOne();
				}
				resolve(false)
			}
		}else{
			resolve(false)
		}
	} catch (err) {
		console.log(err);
		console.log({ message: `Failed to save in the database: ${err} ` })
		resolve(false)
	}
	});
	
}

async function deletePatientAndCreateOther(patientId, req, userId) {
	try {
		const patient = await Patient.findById(patientId);
		if (patient) {
			await patient.deleteOne();
		}
		savePatient(userId, req)
	} catch (err) {
		console.log({ message: `Error deleting the patient: ${err}` })
		savePatient(userId, req)
	}
}

async function sendEmail(req, res) {
	try {
		req.body.email = (req.body.email).toLowerCase();
		const user = await User.findOne({ 'email': req.body.email });
		if (user) {
			let support = new Support()
				support.type = ''
				support.subject = 'Help with account activation'
				support.description = 'Please, help me with my account activation. I did not receive any confirmation email.'
				support.files = []
				support.createdBy = user.userId
				serviceEmail.sendMailSupport(req.body.email, req.body.lang, null, support)
					.then(response => {
						res.status(200).send({ message: 'Support contacted' })
					})
					.catch(response => {
						res.status(200).send({ message: 'Fail sending email' })
					})
		}
	} catch (err) {
		return res.status(500).send({ message: `Error finding the user: ${err}` })
	}
}


async function getUser(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		const user = await User.findById(userId).select('-_id -__v -confirmationCode -loginAttempts -role -lastLogin');
		if (!user) return res.status(404).send({ code: 208, message: `The user does not exist` })

		res.status(200).send({ user })
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

// Whether the logged-in user has accepted the current version of the privacy policy and terms.
async function getTerms(req, res) {
	try {
		const user = await User.findById(req.user).select('termsAccepted');
		if (!user) return res.status(404).send({ code: 208, message: `The user does not exist` })
		const accepted = !!(user.termsAccepted && user.termsAccepted.date && user.termsAccepted.version === consent.TERMS_VERSION);
		res.status(200).send({ accepted: accepted, version: consent.TERMS_VERSION, date: accepted ? user.termsAccepted.date : null })
	} catch (err) {
		console.error('[terms]', err && err.message);
		return res.status(500).send({ message: 'Error making the request' })
	}
}

// Records that the logged-in user accepts the current version, with the date.
async function acceptTerms(req, res) {
	try {
		if (req.body.accepted !== true || req.body.version !== consent.TERMS_VERSION) {
			return res.status(400).send({ message: 'Invalid request', version: consent.TERMS_VERSION })
		}
		const date = new Date();
		const user = await User.findByIdAndUpdate(req.user, { termsAccepted: { date: date, version: consent.TERMS_VERSION } }, { returnDocument: 'after' }).select('termsAccepted');
		if (!user) return res.status(404).send({ code: 208, message: `The user does not exist` })
		res.status(200).send({ accepted: true, version: consent.TERMS_VERSION, date: date })
	} catch (err) {
		console.error('[terms]', err && err.message);
		return res.status(500).send({ message: 'Error making the request' })
	}
}

async function getSettings(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		const user = await User.findById(userId).select('-userName -lang -email -signupDate -_id -__v -confirmationCode -loginAttempts -randomCodeRecoverPass -dateTimeRecoverPass -role -lastLogin');
		if (!user) return res.status(404).send({ code: 208, message: `The user does not exist` })

		res.status(200).send({ user })
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

async function updateUser(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		// Solo el propio usuario y solo los campos del perfil. Antes se aplicaba el cuerpo entero,
		// y con el se podia cambiar el rol, el grupo o los permisos.
		if (String(userId) !== String(req.user)) {
			return res.status(403).send({ message: 'Access denied.' })
		}
		const allowed = ['userName', 'lastName', 'lang', 'massunit', 'lengthunit', 'iscaregiver']
		const update = {}
		for (const field of allowed) {
			if (req.body && req.body[field] !== undefined) update[field] = req.body[field]
		}

		const userUpdated = await User.findByIdAndUpdate(userId, update, { select: '-_id userName lastName lang email signupDate massunit lengthunit iscaregiver', returnDocument: 'after' });
		res.status(200).send({ user: userUpdated })
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

async function deleteUser(req, res) {
	try {
		let userId = req.params.userId

		const user = await User.findById(userId);
		if (user) {
			await user.deleteOne();
			res.status(200).send({ message: `The user has been deleted.` })
		} else {
			return res.status(404).send({ code: 208, message: `Error deleting the user` })
		}
	} catch (err) {
		return res.status(500).send({ message: `Error deleting the user: ${err}` })
	}
}


async function getUserName(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		const user = await User.findById(userId).select('-_id -__v -confirmationCode -loginAttempts -role -lastLogin');
		if (user) {
			res.status(200).send({ userName: user.userName, lastName: user.lastName, idUser: req.params.userId, email: user.email, iscaregiver: user.iscaregiver })
		}else{
			res.status(200).send({ userName: '', lastName: '', idUser: req.params.userId, iscaregiver: false})
		}
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

async function getUserEmail(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		const user = await User.findById(userId).select('-_id -__v -confirmationCode -loginAttempts -role -lastLogin');
		var result = "Jhon";
		if (user) {
			result = user.email;
		}
		res.status(200).send({ email: result })
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

async function changeiscaregiver (req, res){
	try {
		let userId= crypt.decrypt(req.params.userId);

		await User.findByIdAndUpdate(userId, { iscaregiver: req.body.iscaregiver }, {select: '-createdBy', returnDocument: 'after'});
		res.status(200).send({message: 'iscaregiver changed'})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}


async function getRangeDate(req, res) {
	try {
		let userId = crypt.decrypt(req.params.userId);
		const user = await User.findById(userId).select('-_id -__v -confirmationCode -loginAttempts -role -lastLogin');
		var result = "month";
		if (user) {
			result = user.rangeDate;
		}
		res.status(200).send({ rangeDate: result })
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

async function changeRangeDate (req, res){
	try {
		let userId= crypt.decrypt(req.params.userId);

		await User.findByIdAndUpdate(userId, { rangeDate: req.body.rangeDate }, {select: '-createdBy', returnDocument: 'after'});
		res.status(200).send({message: 'rangeDate changed'})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

module.exports = {
	signWith,
	getUser,
	getSettings,
	getTerms,
	acceptTerms,
	updateUser,
	deleteUser,
	sendEmail,
	getUserName,
	getUserEmail,
	changeiscaregiver,
	getRangeDate,
	changeRangeDate
}
