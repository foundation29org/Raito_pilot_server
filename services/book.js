const config = require('../config')
const axios = require('axios');

// Solo estas funciones de af29; el nombre llega del cliente y forma parte de la URL.
const ALLOWED_FUNCTIONS = ['HttpTrigger1', 'duchenne', 'raitoInmuno'];

function callBook (req, res){
  const funct = req.body && req.body.funct;
  if(!ALLOWED_FUNCTIONS.includes(funct)){
    return res.status(400).send({ "msg": "Invalid function", "status": 400 });
  }

  // La clave va en la cabecera, no en la URL: los errores de axios incluyen la URL.
  return axios.post(`https://af29.azurewebsites.net/api/${funct}`, req.body, {
    headers: { 'x-functions-key': config.functionKey }
  })
  .then(response => {
    res.status(200).send(response.data);
  })
  .catch(error => {
    // No registrar ni devolver el error completo: lleva la configuración de la petición, con la clave.
    console.error('[callBook]', funct, (error.response && error.response.status) || error.code || 'error');
    res.status(500).send({ "msg": "Book service error", "status": 500 });
  });
}


module.exports = {
	callBook
}
