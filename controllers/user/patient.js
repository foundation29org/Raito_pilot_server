// functions for each call of the api on patient. Use the patient model

'use strict'

// add the patient model
const Patient = require('../../models/patient')
const User = require('../../models/user')
const Phenotype = require ('../../models/phenotype')
const Group = require('../../models/group')
const Session = require('../../models/session')
const crypt = require('../../services/crypt')
const consent = require('../../services/consent')
const vcServiceCtrl = require('../../services/vc.js')
const f29azureService = require("../../services/f29azure")

/**
 * @api {get} https://raito.care/api/patients-all/:userId Get patient list of a user
 * @apiName getPatientsUser
 * @apiDescription This method read the patient list of a user. For each patient you have, you will get: patientId, name, and last name.
 * @apiGroup Patients
 * @apiVersion 1.0.0
 * @apiExample {js} Example usage:
 *   this.http.get('https://raito.care/api/patients-all/'+userId)
 *    .subscribe( (res : any) => {
 *      console.log('patient list: '+ res.listpatients);
 *      if(res.listpatients.length>0){
 *        console.log("patientId" + res.listpatients[0].sub +", Patient Name: "+ res.listpatients[0].patientName+", Patient surname: "+ res.listpatients[0].surname);
 *      }
 *     }, (err) => {
 *      ...
 *     }
 *
 * @apiHeader {String} authorization Users unique access-key. For this, go to  [Get token](#api-Access_token-signIn)
 * @apiHeaderExample {json} Header-Example:
 *     {
 *       "authorization": "Bearer eyJ0eXAiOiJKV1QiLCJhbGciPgDIUzI1NiJ9.eyJzdWIiOiI1M2ZlYWQ3YjY1YjM0ZTQ0MGE4YzRhNmUyMzVhNDFjNjEyOThiMWZjYTZjMjXkZTUxMTA9OGVkN2NlODMxYWY3IiwiaWF0IjoxNTIwMzUzMDMwLCJlcHAiOjE1NTE4ODkwMzAsInJvbGUiOiJVc2VyIiwiZ3JvdDEiOiJEdWNoZW5uZSBQYXJlbnQgUHJfrmVjdCBOZXRoZXJsYW5kcyJ9.MloW8eeJ857FY7-vwxJaMDajFmmVStGDcnfHfGJx05k"
 *     }
 * @apiParam {String} userId User unique ID. More info here:  [Get token and userId](#api-Access_token-signIn)
 * @apiSuccess {Object} listpatients You get a list of patients (usually only one patient), with your patient id, name, and surname.
 * @apiSuccessExample Success-Response:
 * HTTP/1.1 200 OK
 * {"listpatients":
 *  {
 *   "sub": "1499bb6faef2c95364e2f4tt2c9aef05abe2c9c72110a4514e8c4c3fb038ff30",
 *   "patientName": "Jhon",
 *   "surname": "Doe"
 *  },
 *  {
 *   "sub": "5499bb6faef2c95364e2f4ee2c9aef05abe2c9c72110a4514e8c4c4gt038ff30",
 *   "patientName": "Peter",
 *   "surname": "Tosh"
 *  }
 * }
 *
 */

async function getPatientsUser (req, res){
	try {
		let userId= crypt.decrypt(req.params.userId);

		const user = await User.findById(userId).select('-_id -__v -confirmationCode -loginAttempts -lastLogin');
		if(!user) return res.status(404).send({code: 208, message: 'The user does not exist'})

		if(user.role == 'User'){
			const patients = await Patient.find({"createdBy": userId});

			var listpatients = [];

			patients.forEach(function(u) {
				var id = u._id.toString();
				var idencrypt= crypt.encrypt(id);
				listpatients.push({sub:idencrypt, patientName: u.patientName, surname: u.surname, birthDate: u.birthDate, gender: u.gender, country: u.country, group: u.group});
			});

			res.status(200).send({listpatients})
		}else if(user.role == 'Clinical' || user.role == 'SuperAdmin' || user.role == 'Admin'){

			const patients = await Patient.find({"createdBy": userId});

			var listpatients = [];

			patients.forEach(function(u) {
				var id = u._id.toString();
				var idencrypt= crypt.encrypt(id);
				listpatients.push({sub:idencrypt, patientName: u.patientName, surname: u.surname, isArchived: u.isArchived, birthDate: u.birthDate, gender: u.gender, country: u.country, group: u.group});
			});

			res.status(200).send({listpatients})
		}else{
			res.status(401).send({message: 'without permission'})
		}
	} catch (err) {
		return res.status(500).send({message: 'Error making the request:'})
	}
}


/**
 * @api {get} https://raito.care/api/patients/:patientId Get patient
 * @apiName getPatient
 * @apiDescription This method read data of a Patient
 * @apiGroup Patients
 * @apiVersion 1.0.0
 * @apiExample {js} Example usage:
 *   this.http.get('https://raito.care/api/patients/'+patientId)
 *    .subscribe( (res : any) => {
 *      console.log('patient info: '+ res.patient);
 *     }, (err) => {
 *      ...
 *     }
 *
 * @apiHeader {String} authorization Users unique access-key. For this, go to  [Get token](#api-Access_token-signIn)
 * @apiHeaderExample {json} Header-Example:
 *     {
 *       "authorization": "Bearer eyJ0eXAiOiJKV1QiLCJhbGciPgDIUzI1NiJ9.eyJzdWIiOiI1M2ZlYWQ3YjY1YjM0ZTQ0MGE4YzRhNmUyMzVhNDFjNjEyOThiMWZjYTZjMjXkZTUxMTA9OGVkN2NlODMxYWY3IiwiaWF0IjoxNTIwMzUzMDMwLCJlcHAiOjE1NTE4ODkwMzAsInJvbGUiOiJVc2VyIiwiZ3JvdDEiOiJEdWNoZW5uZSBQYXJlbnQgUHJfrmVjdCBOZXRoZXJsYW5kcyJ9.MloW8eeJ857FY7-vwxJaMDajFmmVStGDcnfHfGJx05k"
 *     }
 * @apiParam {String} patientId Patient unique ID. More info here:  [Get patientId](#api-Patients-getPatientsUser)
 * @apiSuccess {string="male","female"} gender Gender of the Patient.
 * @apiSuccess {String} phone1 Phone number of the Patient.
 * @apiSuccess {String} phone2 Other phone number of the Patient.
 * @apiSuccess {String} country Country code of residence of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiSuccess {String} province Province or region code of residence of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiSuccess {String} city City of residence of the Patient.
 * @apiSuccess {String} postalCode PostalCode of residence of the Patient.
 * @apiSuccess {String} street Street of residence of the Patient.
 * @apiSuccess {String} countrybirth Country birth of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiSuccess {String} provincebirth Province birth of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiSuccess {String} citybirth City birth of the Patient.
 * @apiSuccess {Date} birthDate Date of birth of the patient.
 * @apiSuccess {String} patientName Name of the Patient.
 * @apiSuccess {String} surname Surname of the Patient.
 * @apiSuccess {Object} parents Data about parents of the Patient. The highEducation field can be ... The profession field is a free field
 * @apiSuccess {Object} siblings Data about siblings of the Patient. The affected field can be yes or no. The gender field can be male or female
 * @apiSuccessExample Success-Response:
 * HTTP/1.1 200 OK
 * {"patient":
 *   {
 *     "gender":"male",
 *     "phone2":"",
 *     "phone1":"",
 *     "country":"NL",
 *     "province":"Groningen",
 *     "city":"narnias",
 *     "postalCode":"",
 *     "street":"",
 *     "countrybirth":"SL",
 *     "provincebirth":"Barcelona",
 *     "citybirth":"narnia",
 *     "birthDate":"1984-06-13T00:00:00.000Z",
 *     "surname":"aa",
 *     "patientName":"aa",
 *     "parents":[{"_id":"5a6f4b71f600d806044f3ef5","profession":"","highEducation":""}],
 *     "siblings":[{"_id":"5a6f4b71f600d806044f3ef4","affected":null,"gender":""}]
 *   }
 * }
 *
 */

async function getPatient (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);

		const patient = await Patient.findById(patientId).select('-_id -createdBy');
		if(!patient) return res.status(202).send({message: `The patient does not exist`})

		res.status(200).send({patient})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}


/**
 * @api {put} https://raito.care/api/patients/:patientId Update Patient
 * @apiName updatePatient
 * @apiDescription This method allows to change the data of a patient.
 * @apiGroup Patients
 * @apiVersion 1.0.0
 * @apiExample {js} Example usage:
 *   var patient = {patientName: '', surname: '', street: '', postalCode: '', citybirth: '', provincebirth: '', countrybirth: null, city: '', province: '', country: null, phone1: '', phone2: '', birthDate: null, gender: null, siblings: [], parents: []};
 *   this.http.put('https://raito.care/api/patients/'+patientId, patient)
 *    .subscribe( (res : any) => {
 *      console.log('patient info: '+ res.patientInfo);
 *     }, (err) => {
 *      ...
 *     }
 *
 * @apiHeader {String} authorization Users unique access-key. For this, go to  [Get token](#api-Access_token-signIn)
 * @apiHeaderExample {json} Header-Example:
 *     {
 *       "authorization": "Bearer eyJ0eXAiOiJKV1QiLCJhbGciPgDIUzI1NiJ9.eyJzdWIiOiI1M2ZlYWQ3YjY1YjM0ZTQ0MGE4YzRhNmUyMzVhNDFjNjEyOThiMWZjYTZjMjXkZTUxMTA9OGVkN2NlODMxYWY3IiwiaWF0IjoxNTIwMzUzMDMwLCJlcHAiOjE1NTE4ODkwMzAsInJvbGUiOiJVc2VyIiwiZ3JvdDEiOiJEdWNoZW5uZSBQYXJlbnQgUHJfrmVjdCBOZXRoZXJsYW5kcyJ9.MloW8eeJ857FY7-vwxJaMDajFmmVStGDcnfHfGJx05k"
 *     }
 * @apiParam {String} patientId Patient unique ID. More info here:  [Get patientId](#api-Patients-getPatientsUser)
 * @apiParam (body) {string="male","female"} gender Gender of the Patient.
 * @apiParam (body) {String} phone1 Phone number of the Patient.
 * @apiParam (body) {String} phone2 Other phone number of the Patient.
 * @apiParam (body) {String} country Country code of residence of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiParam (body) {String} province Province or region code of residence of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiParam (body) {String} city City of residence of the Patient.
 * @apiParam (body) {String} [postalCode] PostalCode of residence of the Patient.
 * @apiParam (body) {String} [street] Street of residence of the Patient.
 * @apiParam (body) {String} countrybirth Country birth of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiParam (body) {String} provincebirth Province birth of the Patient. (<a href="https://github.com/astockwell/countries-and-provinces-states-regions" target="_blank">ISO_3166-2</a>)
 * @apiParam (body) {String} citybirth City birth of the Patient.
 * @apiParam (body) {Date} birthDate Date of birth of the patient.
 * @apiParam (body) {String} patientName Name of the Patient.
 * @apiParam (body) {String} surname Surname of the Patient.
 * @apiParam (body) {Object} [parents] Data about parents of the Patient. The highEducation field can be ... The profession field is a free field
 * @apiParam (body) {Object} [siblings] Data about siblings of the Patient. The affected field can be yes or no. The gender field can be male or female
 * @apiSuccess {Object} patientInfo patientId, name, and surname.
 * @apiSuccess {String} message If the patient has been created correctly, it returns the message 'Patient updated'.
 * @apiSuccessExample Success-Response:
 * HTTP/1.1 200 OK
 * {"patientInfo":
 *  {
 *   "sub": "1499bb6faef2c95364e2f4tt2c9aef05abe2c9c72110a4514e8c4c3fb038ff30",
 *   "patientName": "Jhon",
 *   "surname": "Doe"
 *  },
 * "message": "Patient updated"
 * }
 *
 */

async function updatePatient (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);
		let update = req.body
	  var avatar = '';
	  if(req.body.avatar==undefined){
	    if(req.body.gender!=undefined){
	      if(req.body.gender=='male'){
					avatar='boy-0'
				}else if(req.body.gender=='female'){
					avatar='girl-0'
				}
	    }
	  }else{
	    avatar = req.body.avatar;
	  }
	  // This form can only withdraw the consent to the group; giving it goes through PUT /patient/consentgroup.
	  var consentUpdate = {};
	  if(req.body.deleteConsent || req.body.consentgroup === 'false' || req.body.consentgroup === false){
		const current = await Patient.findById(patientId).select('consentgroup');
		if(current && current.consentgroup == 'true'){
			consentUpdate = { consentgroup: 'false', consentgroupDate: new Date(), consentgroupVersion: '' };
		}
	  }

	  const patientUpdated = await Patient.findByIdAndUpdate(patientId, { gender: req.body.gender, birthDate: req.body.birthDate, patientName: req.body.patientName, surname: req.body.surname, relationship: req.body.relationship, country: req.body.country, previousDiagnosis: req.body.previousDiagnosis, avatar: avatar, group: req.body.group, ...consentUpdate, modules: req.body.modules, tobaccoUse: req.body.tobaccoUse, avgCigarettesPerDay: req.body.avgCigarettesPerDay, numberSmokingYears: req.body.numberSmokingYears, specificDiet: req.body.specificDiet, specificDietDescription: req.body.specificDietDescription, physicalExercise: req.body.physicalExercise, physicalExerciseDescription: req.body.physicalExerciseDescription}, {returnDocument: 'after'});
		var id = patientUpdated._id.toString();
		var idencrypt= crypt.encrypt(id);
		var patientInfo = {sub:idencrypt, patientName: patientUpdated.patientName, surname: patientUpdated.surname, birthDate: patientUpdated.birthDate, gender: patientUpdated.gender, country: patientUpdated.country, previousDiagnosis: patientUpdated.previousDiagnosis, avatar: patientUpdated.avatar, group: patientUpdated.group, consentgroup: patientUpdated.consentgroup, modules: patientUpdated.modules, tobaccoUse: patientUpdated.tobaccoUse, avgCigarettesPerDay:patientUpdated.avgCigarettesPerDay, numberSmokingYears:patientUpdated.numberSmokingYears, specificDiet: patientUpdated.specificDiet, specificDietDescription: patientUpdated.specificDietDescription, physicalExercise: patientUpdated.physicalExercise, physicalExerciseDescription: patientUpdated.physicalExerciseDescription};
		let containerName = (idencrypt).substr(1);
		await f29azureService.createContainers(containerName);
		res.status(200).send({message: 'Patient updated', patientInfo})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function consentgroup (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);
		var newConsent = (req.body.consentgroup === true || req.body.consentgroup === 'true') ? 'true' : 'false';
		// Only the user who created the patient can give or withdraw the consent. The date and the version of the text are kept.
		const patient = await Patient.findOneAndUpdate({ _id: patientId, createdBy: req.user }, { consentgroup: newConsent, consentgroupDate: new Date(), consentgroupVersion: newConsent == 'true' ? consent.GROUP_CONSENT_VERSION : '' }, {select: '-createdBy', returnDocument: 'after'});
		if(!patient) return res.status(403).send({message: 'Forbidden'})
		res.status(200).send({message: 'consent changed', consent: newConsent})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function getConsentGroup (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);

		const patient = await Patient.findById(patientId).select('-_id -createdBy');
		res.status(200).send({consentgroup: patient.consentgroup})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function setChecks (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);

		await Patient.findByIdAndUpdate(patientId, { checks: req.body.checks }, {select: '-createdBy', returnDocument: 'after'});
		res.status(200).send({message: 'checks changed'})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function getChecks (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);

		const patient = await Patient.findById(patientId).select('-_id -createdBy');
		res.status(200).send({checks: patient.checks})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function setBirthDate (req, res){
	try {
		let patientId= crypt.decrypt(req.params.patientId);

		await Patient.findByIdAndUpdate(patientId, { birthDate: req.body.birthDate }, {select: '-createdBy', returnDocument: 'after'});
		res.status(200).send({message: 'birthDate changed'})
	} catch (err) {
		return res.status(500).send({message: `Error making the request: ${err}`})
	}
}

async function getModules(req, res) {
	try {
		let patientId = crypt.decrypt(req.params.patientId);
		const patient = await Patient.findById(patientId).select('-_id');
		if (patient) {
			if (patient.modules) {
				res.status(200).send({ modules: patient.modules })
			}else{
				res.status(200).send({ modules: ["seizures"] })
			}
		}else{
			res.status(200).send({ modules: ["seizures"]})
		}
	} catch (err) {
		return res.status(500).send({ message: `Error making the request: ${err}` })
	}
}

module.exports = {
	getPatientsUser,
	getPatient,
	updatePatient,
  consentgroup,
  getConsentGroup,
  setChecks,
  getChecks,
  setBirthDate,
  getModules
}
