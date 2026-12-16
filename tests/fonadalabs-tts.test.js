const assert = require('node:assert/strict');
const test = require('node:test');
const { Fonadalabs } = require('../dist/nodes/Fonadalabs/Fonadalabs.node.js');

function context(parameters, request) {
  return {
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name) => parameters[name],
    getNode: () => ({ name: 'FonadaLabs TTS', type: 'fonadalabs', typeVersion: 1, position: [0, 0], parameters: {} }),
    continueOnFail: () => false,
    helpers: {
      httpRequestWithAuthentication: request,
      prepareBinaryData: async (data, fileName, mimeType) => ({ data: data.toString('base64'), fileName, mimeType }),
    },
  };
}

test('one node provides Audio and Speech resources', () => {
  const node = new Fonadalabs().description;
  assert.equal(node.name, 'fonadalabs');
  assert.deepEqual(node.properties[0].options.map(({ value }) => value), ['audio', 'speech']);
});

test('TTS sends the expected form and returns MP3 binary output', async () => {
  let options;
  const input = { resource: 'speech', operation: 'generate', text: 'Hello', shareId: 'voice-123', speechLanguage: 'en' };
  const request = async (_credential, value) => {
    options = value;
    return Buffer.from([0x49, 0x44, 0x33, 0, 1]);
  };
  const [[result]] = await new Fonadalabs().execute.call(context(input, request));
  assert.equal(options.url, 'https://api.fonada.ai/v1/voice-clone/chunks');
  assert.equal(options.body.get('model'), 'klone_v2_flash');
  assert.equal(options.body.get('share_id'), 'voice-123');
  assert.equal(options.body.get('output_audio_codec'), 'mp3');
  assert.equal(options.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(result.binary.data.mimeType, 'audio/mpeg');
  assert.equal(result.json.bytes, 5);
});


test('existing ASR Audio → Transcribe workflow still uploads binary audio', async () => {
  let options;
  const ctx = context({ resource: 'audio', operation: 'transcribe', inputType: 'binary', binaryProperty: 'data', language: 'en' }, async (_credential, value) => {
    options = value;
    return { text: 'hello' };
  });
  ctx.getInputData = () => [{ json: {}, binary: { data: { fileName: 'sample.wav', mimeType: 'audio/wav' } } }];
  ctx.helpers.getBinaryDataBuffer = async () => Buffer.from([0x52, 0x49, 0x46, 0x46]);
  const [[result]] = await new Fonadalabs().execute.call(ctx);
  assert.equal(options.url, 'https://api.fonada.ai/v3/asr/transcribe');
  assert.equal(options.body.get('language_id'), 'en');
  assert.equal(options.body.get('file').name, 'sample.wav');
  assert.equal(result.json.text, 'hello');
});
