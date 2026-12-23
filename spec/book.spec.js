// Prueba services/book.js sin red ni configuración real: config y axios se sustituyen.
const path = require('path');

const KEY = 'clave-de-prueba';

function stub(file, exports) {
  require.cache[file] = { id: file, filename: file, loaded: true, exports };
}

function fakeRes() {
  return {
    status(code) { this.code = code; return this; },
    send(body) { this.body = body; return this; }
  };
}

describe('callBook', () => {
  const configFile = path.join(__dirname, '..', 'config.js');
  const axiosFile = require.resolve('axios');
  const bookFile = require.resolve('../services/book');
  const Module = require('module');
  let axiosPost, callBook, saved, savedResolve, logged;

  beforeEach(() => {
    saved = { config: require.cache[configFile], axios: require.cache[axiosFile] };
    savedResolve = Module._resolveFilename;
    // config.js no está en git: se resuelve aunque el fichero no exista
    Module._resolveFilename = function (request, ...rest) {
      return request === '../config' ? configFile : savedResolve.call(this, request, ...rest);
    };
    stub(configFile, { functionKey: KEY });
    axiosPost = jasmine.createSpy('post');
    stub(axiosFile, { post: axiosPost });
    delete require.cache[bookFile];
    callBook = require('../services/book').callBook;
    logged = [];
    spyOn(console, 'error').and.callFake((...args) => logged.push(args));
  });

  afterEach(() => {
    Module._resolveFilename = savedResolve;
    delete require.cache[bookFile];
    for (const [file, value] of [[configFile, saved.config], [axiosFile, saved.axios]]) {
      if (value) require.cache[file] = value; else delete require.cache[file];
    }
  });

  it('llama a las funciones permitidas con la clave en la cabecera', async () => {
    for (const funct of ['HttpTrigger1', 'duchenne', 'raitoInmuno']) {
      axiosPost.and.resolveTo({ data: { data: 'ok' } });
      const res = fakeRes();
      await callBook({ body: { funct, question: 'q' } }, res);
      const [url, body, options] = axiosPost.calls.mostRecent().args;
      expect(url).toBe(`https://af29.azurewebsites.net/api/${funct}`);
      expect(body.question).toBe('q');
      expect(options.headers['x-functions-key']).toBe(KEY);
      expect(res.code).toBe(200);
      expect(res.body).toEqual({ data: 'ok' });
    }
  });

  it('rechaza cualquier otro nombre sin hacer la llamada', async () => {
    for (const funct of ['../admin/host/status', 'aemps', 'HttpTrigger1?x=1', '', undefined, ['duchenne'], { a: 1 }]) {
      const res = fakeRes();
      await callBook({ body: { funct } }, res);
      expect(res.code).toBe(400);
    }
    const res = fakeRes();
    await callBook({}, res);
    expect(res.code).toBe(400);
    expect(axiosPost).not.toHaveBeenCalled();
  });

  it('no devuelve ni registra la clave cuando falla la llamada', async () => {
    const error = Object.assign(new Error('Request failed'), {
      response: { status: 404 },
      config: { url: `https://af29.azurewebsites.net/api/x?code=${KEY}`, headers: { 'x-functions-key': KEY } }
    });
    axiosPost.and.rejectWith(error);
    const res = fakeRes();
    await callBook({ body: { funct: 'duchenne' } }, res);
    expect(res.code).toBe(500);
    expect(res.body).toEqual({ msg: 'Book service error', status: 500 });
    expect(JSON.stringify(res.body)).not.toContain(KEY);
    expect(JSON.stringify(logged)).not.toContain(KEY);
  });
});
