const config = require('../config')
const axios = require('axios');

function callBook (req, res){
  var jsonText = req.body;
  console.log(jsonText)
  const allowedFunctions = new Set(['duchenne']);
  const requestedFunct = req.body && req.body.funct;
  if (!allowedFunctions.has(requestedFunct)) {
    return res.status(400).send({
      "msg": "Invalid function",
      "status": 400
    })
  }
  const funct = requestedFunct;
  //const functionUrl = `http://127.0.0.1:7071/api/${funct}?code=${config.functionKey}`;
  const functionUrl = `https://af29.azurewebsites.net/api/${funct}?code=${config.functionKey}`;
  axios.post(functionUrl, jsonText)
  .then(async response => {
      try {
          // const jsonObject = JSON.parse(response.data.table);
        res.status(200).send(response.data)
      } catch (error) {
          console.log(error)
          var respu = {
              "msg": error,
              "status": 500
          }
          res.status(500).send(respu)
      }

  })
  .catch(error => {
      console.error(error);
      var respu = {
          "msg": error,
          "status": 500
      }
      res.status(500).send(respu)
  });
}


module.exports = {
	callBook
}
