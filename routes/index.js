// file that contains the routes of the api
'use strict'

const express = require('express')

const userCtrl = require('../controllers/all/user')
const langCtrl = require('../controllers/all/lang')
const patientCtrl = require('../controllers/user/patient')
const deleteAccountCtrl = require('../controllers/user/delete')
const importResourcesCtrl = require('../controllers/user/importresources')
const phenotypeCtrl = require('../controllers/user/patient/phenotype')
const superAdmninLangCtrl = require('../controllers/superadmin/lang')
const admninLangCtrl = require('../controllers/admin/lang')
const eoCtrl = require('../controllers/superadmin/eousers')
const f29azureserviceCtrl = require('../services/f29azure')
const f29gatewayCtrl = require('../services/f29gateway')
const supportCtrl = require('../controllers/all/support')
const seizuresCtrl = require('../controllers/user/patient/seizures')
const inmunodeficienciesCtrl = require('../controllers/user/patient/inmunodeficiencies')
const appointmentsCtrl = require('../controllers/user/patient/appointments')
const groupCtrl = require('../controllers/all/group')
const medicationCtrl = require('../controllers/user/patient/medication')
const { ownsAppointment, ownsDocument, ownsDrugAndPatient, ownsFeel, ownsHeight, ownsInmuno, ownsMedication, ownsMedicationAndPatient, ownsPatient, ownsPatientAndMedication, ownsPhenotype, ownsPhenotypeHistory, ownsSeizure, ownsUser, ownsWeight } = require('../middlewares/patientOwner')
const doseCtrl = require('../controllers/user/patient/dose')
const feelCtrl = require('../controllers/user/patient/feel')
const promCtrl = require('../controllers/user/patient/questionnaire')
const docsCtrl = require('../controllers/user/patient/documents')
const weightCtrl = require('../controllers/user/patient/weight')
const heightCtrl = require('../controllers/user/patient/height')
const openRaitoCtrl = require('../controllers/all/openraito')
const vcServiceCtrl = require('../services/vc.js')
const verifierServiceCtrl = require('../services/verifier.js')
const resourcesCtrl = require('../controllers/all/resources.js')
const openAIserviceCtrl = require('../services/openai')
const openAIserviceCtrl2 = require('../services/openai2')
const bookCtrl = require('../services/book')

const auth = require('../middlewares/auth')
const sharedCtrl = require('../middlewares/shared')
const roles = require('../middlewares/roles')
const rateLimit = require('../middlewares/ratelimit')
const limitPublic = rateLimit.limit(10, 15*60*1000)
const limitLogin = rateLimit.limit(30, 15*60*1000)
const cors = require('cors');
const api = express.Router()
const config= require('../config')
const dbConnect = require('../db_connect')
const whitelist = config.allowedOrigins;
const requireAccountsDb = dbConnect.requireConnections(['accounts'])

  // Middleware personalizado para CORS
function corsWithOptions(req, res, next) {
    const corsOptions = {
      origin: function (origin, callback) {
        if (whitelist.includes(origin)) {
          callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
      },
    };
  
    cors(corsOptions)(req, res, next);
  }

api.get('/health', function (req, res) {
  res.status(200).send({
    status: 'ok',
    databases: dbConnect.getDbStatus()
  })
})

api.get('/health/db', function (req, res) {
  const databases = dbConnect.getDbStatus()
  const isHealthy = databases.accounts.readyState === 1 && databases.data.readyState === 1

  res.status(isHealthy ? 200 : 503).send({
    status: isHealthy ? 'ok' : 'unavailable',
    databases: databases
  })
})

// user routes, using the controller user, this controller has methods
//routes for login-logout
api.post('/signwith', limitLogin, userCtrl.signWith)
// activarcuenta
api.post('/sendEmail', limitPublic, userCtrl.sendEmail)

api.get('/users/:userId', auth(roles.All), ownsUser, userCtrl.getUser)
api.get('/users/settings/:userId', auth(roles.All), ownsUser, userCtrl.getSettings)
api.get('/terms', auth(roles.All), userCtrl.getTerms)
api.put('/terms', auth(roles.All), userCtrl.acceptTerms)
api.put('/users/:userId', auth(roles.AllLessResearcher), ownsUser, userCtrl.updateUser)
api.delete('/users/:userId', auth(roles.AllLessResearcher), ownsUser, userCtrl.deleteUser)//de momento no se usa
api.get('/users/name/:userId', auth(roles.All), ownsUser, userCtrl.getUserName)
api.get('/users/email/:userId', auth(roles.All), ownsUser, userCtrl.getUserEmail)
api.put('/users/changeiscaregiver/:userId', auth(roles.AllLessResearcher), ownsUser, userCtrl.changeiscaregiver)
api.get('/users/rangedate/:userId', auth(roles.All), ownsUser, userCtrl.getRangeDate)
api.put('/users/changerangedate/:userId', auth(roles.AllLessResearcher), ownsUser, userCtrl.changeRangeDate)

//delete account
api.post('/deleteaccount/:userId', auth(roles.All), ownsUser, deleteAccountCtrl.deleteAccount)

//import resources
api.post('/massiveresources/:patientId', auth(roles.OnlyUser), ownsPatient, importResourcesCtrl.saveMassiveResources)

// patient routes, using the controller patient, this controller has methods
api.get('/patients-all/:userId', auth(roles.All), ownsUser, patientCtrl.getPatientsUser)
api.get('/patients/:patientId', auth(roles.All), ownsPatient, patientCtrl.getPatient)
api.put('/patients/:patientId', auth(roles.UserClinical), ownsPatient, patientCtrl.updatePatient)
api.put('/patient/consentgroup/:patientId', auth(roles.All), ownsPatient, patientCtrl.consentgroup)
api.get('/patient/consentgroup/:patientId', auth(roles.All), ownsPatient, patientCtrl.getConsentGroup)
api.put('/patient/checks/:patientId', auth(roles.All), ownsPatient, patientCtrl.setChecks)
api.get('/patient/checks/:patientId', auth(roles.All), ownsPatient, patientCtrl.getChecks)
api.put('/patient/birthdate/:patientId', auth(roles.All), ownsPatient, patientCtrl.setBirthDate)
api.get('/patient/modules/:patientId', auth(roles.All), ownsPatient, patientCtrl.getModules)

// phenotypeinfo routes, using the controller socialinfo, this controller has methods
api.post('/openraito/phenotypes/:patientId', sharedCtrl.shared(), phenotypeCtrl.getPhenotype)
api.post('/openraito/v2/phenotypes/:patientId', sharedCtrl.shared2(), phenotypeCtrl.getPhenotype)
api.post('/openraito/invitation/phenotypes/:patientId', sharedCtrl.sharedInvitation(), phenotypeCtrl.getPhenotype)
api.get('/phenotypes/:patientId',auth(roles.All), ownsPatient, phenotypeCtrl.getPhenotype)
api.post('/phenotypes/:patientId', auth(roles.UserClinicalSuperAdmin), ownsPatient, phenotypeCtrl.savePhenotype)
api.put('/phenotypes/:phenotypeId', auth(roles.UserClinicalSuperAdmin), ownsPhenotype, phenotypeCtrl.updatePhenotype)
api.delete('/phenotypes/:phenotypeId', auth(roles.UserClinicalSuperAdmin), ownsPhenotype, phenotypeCtrl.deletePhenotype)//de momento no se usa
api.get('/phenotypes/history/:patientId', auth(roles.All), ownsPatient, phenotypeCtrl.getPhenotypeHistory)//de momento no se usa
api.delete('/phenotypes/history/:phenotypeId', auth(roles.UserClinicalSuperAdmin), ownsPhenotypeHistory, phenotypeCtrl.deletePhenotypeHistoryRecord)//de momento no se usa

//superadmin routes, using the controllers of folder Admin, this controller has methods
api.post('/superadmin/lang/:userId', auth(roles.SuperAdmin), superAdmninLangCtrl.updateLangFile)
///no se usa las 2 siguientes
//api.put('/superadmin/langs/:userId', auth, superAdmninLangCtrl.langsToUpdate)
//api.put('/admin/lang/:userId', auth, superAdmninLangCtrl.addlang)
api.put('/superadmin/lang/:userId', auth(roles.SuperAdmin), function(req, res){
  req.setTimeout(0) // no timeout
  superAdmninLangCtrl.addlang(req, res)
})
api.delete('/superadmin/lang/:userIdAndLang', auth(roles.SuperAdmin), superAdmninLangCtrl.deletelang)

api.post('/admin/lang/:userId', auth(roles.Admin), admninLangCtrl.requestLangFile)
api.put('/admin/lang/:userId', auth(roles.Admin), admninLangCtrl.requestaddlang)

api.post('/eo/onlypatients/:groupId', auth(roles.Admin), eoCtrl.getOnlyPatients)
api.get('/eo/patients/:groupId', auth(roles.Admin), eoCtrl.getPatients)
api.get('/eo/patient/:patientId', auth(roles.All), ownsPatient, eoCtrl.getInfoPatient)
api.get('/eo/drugs/:groupId', auth(roles.Admin), eoCtrl.getDrugs)
api.get('/eo/phenotypes/:groupId', auth(roles.Admin), eoCtrl.getPhenotypes)
api.get('/eo/feels/:groupId', auth(roles.Admin), eoCtrl.getFeels)
api.get('/eo/proms/:groupId', auth(roles.Admin), eoCtrl.getProms)
api.get('/eo/seizures/:groupId', auth(roles.Admin), eoCtrl.getSeizures)
api.get('/eo/weights/:groupId', auth(roles.Admin), eoCtrl.getWeights)
api.get('/eo/heights/:groupId', auth(roles.Admin), eoCtrl.getHeights)
api.get('/eo/consent/:patientId', auth(roles.Admin), ownsPatient, eoCtrl.haveConsent)

//googledrive
api.get('/eo/createbackup/:patientId', auth(roles.OnlyUser), ownsPatient, eoCtrl.createBackup)
api.post('/eo/backupfile/:userId', auth(roles.OnlyUser), ownsUser, eoCtrl.saveFileId)
api.get('/eo/checkgoogledrive/:userId', auth(roles.OnlyUser), ownsUser, eoCtrl.checkGoogleDrive)

//f29
api.post('/eo/backup/:patientId', auth(roles.OnlyUser), ownsPatient, eoCtrl.saveBackup)
api.get('/eo/checkf29/:userId', auth(roles.OnlyUser), ownsUser, eoCtrl.checkF29)
api.get('/eo/backupf29/:userId', auth(roles.OnlyUser), ownsUser, eoCtrl.getF29)

// lang routes, using the controller lang, this controller has methods
api.get('/langs/', requireAccountsDb, langCtrl.getLangs)

//Support
api.post('/support/', auth(roles.UserClinicalSuperAdmin), supportCtrl.sendMsgSupport)
api.post('/homesupport/', limitPublic, supportCtrl.sendMsgLogoutSupport)
api.get('/support/:userId', auth(roles.UserClinicalSuperAdmin), ownsUser, supportCtrl.getUserMsgs)

//services f29azure
api.get('/getAzureBlobSasTokenWithContainer/:containerName', auth(roles.OnlyUser), f29azureserviceCtrl.getAzureBlobSasTokenWithContainer)

//gateway
api.post('/gateway/search/disease/', f29gatewayCtrl.searchDiseases)
api.post('/gateway/search/symptoms/', f29gatewayCtrl.searchSymptoms)
api.put('/gateway/document/parse', auth(roles.OnlyUser), f29gatewayCtrl.parseDocument)

// seizuresCtrl routes, using the controller seizures, this controller has methods
api.post('/openraito/seizures/dates/:patientId', sharedCtrl.shared(), seizuresCtrl.getSeizuresDate)
api.post('/openraito/v2/seizures/dates/:patientId', sharedCtrl.shared2(), seizuresCtrl.getSeizuresDate)
api.post('/openraito/invitation/seizures/dates/:patientId', sharedCtrl.sharedInvitation(), seizuresCtrl.getSeizuresDate)
api.post('/seizures/dates/:patientId', auth(roles.All), ownsPatient, seizuresCtrl.getSeizuresDate)
api.get('/seizures/:patientId', auth(roles.UserResearcher), ownsPatient, seizuresCtrl.getSeizures)
api.post('/seizures/:patientId', auth(roles.OnlyUser), ownsPatient, seizuresCtrl.saveSeizure)
api.put('/seizures/:seizureId', auth(roles.OnlyUser), ownsSeizure, seizuresCtrl.updateSeizure)
api.delete('/seizures/:seizureId', auth(roles.OnlyUser), ownsSeizure, seizuresCtrl.deleteSeizure)
api.post('/massiveseizures/:patientId', auth(roles.OnlyUser), ownsPatient, seizuresCtrl.saveMassiveSeizure)

api.get('/inmunodeficiencies/:patientId', auth(roles.UserResearcher), ownsPatient, inmunodeficienciesCtrl.getInmunodeficiencies)
api.post('/inmunodeficiencies/:patientId', auth(roles.UserResearcher), ownsPatient, inmunodeficienciesCtrl.saveInmunodeficiencies)
api.put('/inmunodeficiencies/:inmunoId', auth(roles.UserResearcher), ownsInmuno, inmunodeficienciesCtrl.updateInmunodeficiencies)
api.get('/eo/inmunodeficienciesfhir/:groupId', auth(roles.Admin), inmunodeficienciesCtrl.getFhirInmunodeficiencies)
api.get('/eo/inmunodeficiencies/:groupId', auth(roles.Admin), inmunodeficienciesCtrl.getAllInmunodeficiencies)

//appointments
api.get('/lastappointments/:patientId', auth(roles.UserResearcher), ownsPatient, appointmentsCtrl.getLastAppointments)
api.get('/appointments/:patientId', auth(roles.UserResearcher), ownsPatient, appointmentsCtrl.getAppointments)
api.post('/appointments/:patientId', auth(roles.OnlyUser), ownsPatient, appointmentsCtrl.saveAppointment)
api.put('/appointments/:appointmentId', auth(roles.OnlyUser), ownsAppointment, appointmentsCtrl.updateAppointment)
api.delete('/appointments/:appointmentId', auth(roles.OnlyUser), ownsAppointment, appointmentsCtrl.deleteAppointment)

//groups
api.get('/groupsnames', requireAccountsDb, groupCtrl.getGroupsNames)
api.get('/groups', requireAccountsDb, groupCtrl.getGroups)
api.get('/group/:groupId', auth(roles.All), groupCtrl.getGroup)
api.get('/group/phenotype/:groupId', auth(roles.All), groupCtrl.getPhenotypeGroup)
api.get('/group/medications/:groupId', auth(roles.All), groupCtrl.getMedicationsGroup)
api.get('/group/questionnaires/:groupId', auth(roles.All), groupCtrl.getQuestionnairesGroup)
api.put('/group/medications/:userId', auth(roles.SuperAdmin), ownsUser, groupCtrl.updateMedicationsGroup)

//medications
api.post('/openraito/medications/dates/:patientId', sharedCtrl.shared(), medicationCtrl.getMedicationsDate)
api.post('/openraito/v2/medications/dates/:patientId', sharedCtrl.shared2(), medicationCtrl.getMedicationsDate)
api.post('/openraito/invitation/medications/dates/:patientId', sharedCtrl.sharedInvitation(), medicationCtrl.getMedicationsDate)
api.post('/medications/dates/:patientId',auth(roles.All), ownsPatient, medicationCtrl.getMedicationsDate)
api.get('/medications/:patientId', auth(roles.UserResearcher), ownsPatient, medicationCtrl.getMedications)
api.get('/medication/:medicationId', auth(roles.UserResearcher), ownsMedication, medicationCtrl.getMedication)
api.post('/medication/:patientId', auth(roles.OnlyUser), ownsPatient, medicationCtrl.saveMedication)
api.put('/medication/:medicationId', auth(roles.OnlyUser), ownsMedication, medicationCtrl.updateMedication)
api.delete('/medication/:medicationId', auth(roles.OnlyUser), ownsMedication, medicationCtrl.deleteDose)
api.delete('/medications/:drugNameAndPatient', auth(roles.OnlyUser), ownsDrugAndPatient, medicationCtrl.deleteMedication)
api.get('/medications/all/:drugNameAndPatient', auth(roles.UserResearcher), ownsDrugAndPatient, medicationCtrl.getAllMedicationByNameForPatient)

api.delete('/medications/update/:PatientIdAndMedicationId', auth(roles.OnlyUser), ownsPatientAndMedication, medicationCtrl.deleteMedicationByIDAndUpdateStateForThePrevious)
api.put('/medication/newdose/:medicationIdAndPatient', auth(roles.OnlyUser), ownsMedicationAndPatient, medicationCtrl.newDose)
api.put('/medication/stoptaking/:medicationId', auth(roles.OnlyUser), ownsMedication, medicationCtrl.stoptaking)
api.put('/medication/changenotes/:medicationId', auth(roles.OnlyUser), ownsMedication, medicationCtrl.changenotes)
api.put('/medication/sideeffect/:medicationId', auth(roles.OnlyUser), ownsMedication, medicationCtrl.sideeffect)
api.post('/massivesdrugs/:patientId', auth(roles.OnlyUser), ownsPatient, medicationCtrl.saveMassiveDrugs)

api.get('/dose/:patientId', auth(roles.All), ownsPatient, doseCtrl.getDoses)
api.post('/dose/:patientId', auth(roles.OnlyUser), ownsPatient, doseCtrl.saveDose)
api.post('/massiveseizuresdose/:patientId', auth(roles.OnlyUser), ownsPatient, doseCtrl.saveMassiveDose)


// seizuresCtrl routes, using the controller seizures, this controller has methods
api.post('/openraito/feels/dates/:patientId', sharedCtrl.shared(), feelCtrl.getFeelsDates)
api.post('/openraito/v2/feels/dates/:patientId', sharedCtrl.shared2(), feelCtrl.getFeelsDates)
api.post('/openraito/invitation/feels/dates/:patientId', sharedCtrl.sharedInvitation(), feelCtrl.getFeelsDates)
api.post('/feels/dates/:patientId',auth(roles.All), ownsPatient, feelCtrl.getFeelsDates)
api.get('/feels/:patientId', auth(roles.UserResearcher), ownsPatient, feelCtrl.getFeels)
api.post('/feel/:patientId', auth(roles.OnlyUser), ownsPatient, feelCtrl.saveFeel)
api.delete('/feel/:feelId', auth(roles.OnlyUser), ownsFeel, feelCtrl.deleteFeel)

//proms
api.post('/prom/dates/:patientId', auth(roles.All), ownsPatient, promCtrl.getPromsDates)
api.post('/proms/:patientId', auth(roles.OnlyUser), ownsPatient, promCtrl.saveQuestionnaire)

// seizuresCtrl routes, using the controller seizures, this controller has methods
api.get('/documents/:patientId', auth(roles.UserResearcher), ownsPatient, docsCtrl.getDocuments)
api.post('/document/:patientId', auth(roles.OnlyUser), ownsPatient, docsCtrl.saveDocument)
api.put('/document/:documentId', auth(roles.OnlyUser), ownsDocument, docsCtrl.updateDocument)
api.delete('/document/:documentId', auth(roles.OnlyUser), ownsDocument, docsCtrl.deleteDocument)
api.post('/upload', auth(roles.OnlyUser), docsCtrl.uploadFile)
api.post('/deleteBlob', auth(roles.OnlyUser), docsCtrl.deleteBlob)

// weightinfo routes, using the controller socialinfo, this controller has methods
api.get('/weight/:patientId', auth(roles.All), ownsPatient, weightCtrl.getWeight)
api.get('/weights/:patientId', auth(roles.UserResearcher), ownsPatient, weightCtrl.getHistoryWeight)
api.post('/weight/:patientId', auth(roles.OnlyUser), ownsPatient, weightCtrl.saveWeight)
api.delete('/weight/:weightId', auth(roles.OnlyUser), ownsWeight, weightCtrl.deleteWeight)//de momento no se usa

// heighteinfo routes, using the controller socialinfo, this controller has methods
api.get('/height/:patientId', auth(roles.All), ownsPatient, heightCtrl.getHeight)
api.get('/heights/:patientId', auth(roles.UserResearcher), ownsPatient, heightCtrl.getHistoryHeight)
api.post('/height/:patientId', auth(roles.OnlyUser), ownsPatient, heightCtrl.saveHeight)
api.delete('/height/:heightId', auth(roles.OnlyUser), ownsHeight, heightCtrl.deleteHeight)//de momento no se usa

// openraito
api.get('/openraito/patient/generalshare/:patientId', auth(roles.UserResearcher), ownsPatient, openRaitoCtrl.getGeneralShare)
api.post('/openraito/patient/generalshare/:patientId', auth(roles.OnlyUser), ownsPatient, openRaitoCtrl.setGeneralShare)
api.get('/openraito/patient/customshare/:patientId', auth(roles.UserResearcher), ownsPatient, openRaitoCtrl.getCustomShare)
api.post('/openraito/patient/customshare/:patientId', auth(roles.OnlyUser), ownsPatient, openRaitoCtrl.setCustomShare)
api.get('/openraito/patient/individualshare/:patientId', auth(roles.OnlyUser), ownsPatient, openRaitoCtrl.getIndividualShare)
api.post('/openraito/patient/individualshare/:patientId', auth(roles.OnlyUser), ownsPatient, openRaitoCtrl.setIndividualShare)

//vc
api.get('/createissuer/:patientId',auth(roles.UserResearcher), ownsPatient, vcServiceCtrl.requestVC)
api.post('/issuer/issuanceCallback', vcServiceCtrl.issuanceCallback)
api.get('/issuer/issuance-response/:sessionId',auth(roles.UserResearcher), vcServiceCtrl.issuanceResponse)
api.get('/issuer/getAll/:patientId',auth(roles.UserResearcher), ownsPatient, vcServiceCtrl.getAllVC)

//verifier
api.get('/verifier/:patientId',auth(roles.UserResearcher), ownsPatient, verifierServiceCtrl.presentationRequest)
api.post('/verifier/presentation-request-callback', verifierServiceCtrl.presentationRequestCallback)
api.get('/verifier/presentation-response/:sessionId', verifierServiceCtrl.presentationResponse)
api.post('/verifier/presentation-response-b2c', verifierServiceCtrl.presentationResponseb2c)

//resources
api.get('/resources/questionnaire/:questionnaireId',auth(roles.All), resourcesCtrl.getQuestionnaire)
api.post('/resources/questionnaire/:groupId',auth(roles.All), resourcesCtrl.newQuestionnaire)
api.put('/resources/questionnaire/:groupId',auth(roles.All), resourcesCtrl.updateQuestionnaire)
api.post('/resources/questionnaire/add/:groupId',auth(roles.All), resourcesCtrl.addlinkQuestionnaire)
api.post('/resources/questionnaire/remove/:groupId',auth(roles.All), resourcesCtrl.deletelinkQuestionnaire)
api.get('/resources/questionnaires/all',auth(roles.All), resourcesCtrl.getAllQuestionnaires)
api.post('/resources/questionnaire/rate/:groupId',auth(roles.All), resourcesCtrl.rateQuestionnaire)
api.get('/group/configfile/:groupId', resourcesCtrl.getconfigFile)

//services OPENAI
api.post('/callopenai', auth(roles.All), corsWithOptions, openAIserviceCtrl.callOpenAi)
api.post('/callopenai2', corsWithOptions, auth(roles.All), openAIserviceCtrl2.callOpenAi)
api.post('/callbook', auth(roles.All), corsWithOptions, bookCtrl.callBook)

//ruta privada
api.get('/private', auth(roles.AllLessResearcher), (req, res) => {
	res.status(200).send({ message: 'You have access' })
})

module.exports = api
