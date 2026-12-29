/*
* EXPRESS CONFIGURATION FILE
*/
'use strict'

const express = require('express')
const sanitizeInput = require('./middlewares/sanitizeInput')
const compression = require('compression');
const bodyParser = require('body-parser');
const { limit } = require('./middlewares/ratelimit')
const app = express()
app.use(compression());
const api = require ('./routes')
const path = require('path')
//CORS middleware

function setCrossDomain(req, res, next) {
  //instead of * you can define ONLY the sources that we allow.
  res.header('Access-Control-Allow-Origin', '*');
  //http methods allowed for CORS.
  res.header('Access-Control-Allow-Methods', 'GET,PUT,POST,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization, Access-Control-Allow-Origin, Accept, Accept-Language, Origin, User-Agent');
  //res.header('Access-Control-Allow-Headers', '*');
  next();
}

// Antes de leer el cuerpo: 300 peticiones por minuto y dirección. Los límites de cada ruta siguen aparte.
app.use('/api', limit(300, 60*1000));
app.use(bodyParser.urlencoded({limit: '50mb', extended: false}))
app.use(bodyParser.json({limit: '50mb'}))
// quita claves "$..." de body, query y params: evita inyeccion de operadores de MongoDB
app.use(sanitizeInput);
app.use(setCrossDomain);

// use the forward slash with the module api api folder created routes
app.use('/api',api)

app.use('/apidoc',express.static('apidoc', {'index': ['index.html']}))

/*app.use(express.static(path.join(__dirname, 'apidoc')));*/
/*app.get('/doc', function (req, res) {
    res.sendFile('apidoc/index.html', { root: __dirname });
 });*/

//ruta angular, poner carpeta dist publica
app.use(express.static(path.join(__dirname, 'dist')));
//app.use(express.static(path.join(__dirname, 'raito_resources')));
// Send all other requests to the Angular app
app.get('*', limit(300, 60*1000), function (req, res, next) {
    res.sendFile('dist/index.html', { root: __dirname });
 });

module.exports = app
