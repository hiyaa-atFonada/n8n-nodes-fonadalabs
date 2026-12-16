const assert = require('node:assert/strict');
const test = require('node:test');
const { FonadalabsTts } = require('../dist/nodes/FonadalabsTts/FonadalabsTts.node.js');
const { Fonadalabs } = require('../dist/nodes/Fonadalabs/Fonadalabs.node.js');

function context(parameters, request) {
  return {
    getInputData: () => [{ json: {} }],
    getNodeParameter: (name) => parameters[name],
    getNode: () => ({ name: 'FonadaLabs TTS', type: 'fonadalabsTts', typeVersion: 1, position: [0, 0], parameters: {} }),
    continueOnFail: () => false,
    helpers: {
      httpRequestWithAuthentication: request,
      prepareBinaryData: async (data, fileName, mimeType) => ({ data: data.toString('base64'), fileName, mimeType }),
    },
  };
}

test('ASR node remains separately named', () => {
  assert.equal(new Fonadalabs().description.displayName, 'FonadaLabs ASR');
  assert.equal(new FonadalabsTts().description.displayName, 'FonadaLabs TTS');
});

test('TTS sends the expected form and returns MP3 binary output', async () => {
  let options;
  const input = { operation: 'generate', text: 'Hello', shareId: 'voice-123', language: 'en' };
  const request = async (_credential, value) => {
    options = value;
    return Buffer.from([0x49, 0x44, 0x33, 0, 1]);
  };
  const [[result]] = await new FonadalabsTts().execute.call(context(input, request));
  assert.equal(options.url, 'https://api.fonada.ai/v1/voice-clone/chunks');
  assert.equal(options.body.get('model'), 'klone_v2_flash');
  assert.equal(options.body.get('share_id'), 'voice-123');
  assert.equal(options.body.get('output_audio_codec'), 'mp3');
  assert.equal(options.headers['Content-Type'], 'application/x-www-form-urlencoded');
  assert.equal(result.binary.data.mimeType, 'audio/mpeg');
  assert.equal(result.json.bytes, 5);
});
