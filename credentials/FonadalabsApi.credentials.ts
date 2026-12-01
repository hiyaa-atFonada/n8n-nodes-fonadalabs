import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

const PROBE_BOUNDARY = 'n8n-fonadalabs-credential-test';

function makeProbeBody(): string {
	// Use 8-bit PCM so every byte is ASCII-safe when n8n serializes this request.
	const sampleRate = 8000;
	const samples = 8000;
	const wav = Buffer.alloc(44 + samples);
	wav.write('RIFF', 0);
	wav.writeUInt32LE(36 + samples, 4);
	wav.write('WAVEfmt ', 8);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20);
	wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(sampleRate, 24);
	wav.writeUInt32LE(sampleRate, 28);
	wav.writeUInt16LE(1, 32);
	wav.writeUInt16LE(8, 34);
	wav.write('data', 36);
	wav.writeUInt32LE(samples, 40);
	for (let index = 0; index < samples; index++) {
		wav[44 + index] = index % 2 === 0 ? 32 : 96;
	}
	return [
		`--${PROBE_BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="n8n-credential-test.wav"\r\nContent-Type: audio/wav\r\n\r\n`,
		wav.toString('latin1'),
		`\r\n--${PROBE_BOUNDARY}\r\nContent-Disposition: form-data; name="language_id"\r\n\r\nn8n-credential-test\r\n`,
		`--${PROBE_BOUNDARY}--\r\n`,
	].join('');
}

export class FonadalabsApi implements ICredentialType {
	name = 'fonadalabsApi';
	displayName = 'FonadaLabs API';
	icon = {
		light: 'file:../nodes/Fonadalabs/fonadalabs.svg',
		dark: 'file:../nodes/Fonadalabs/fonadalabs.dark.svg',
	} as const;
	documentationUrl = 'https://fonadalabs.ai/docs/speech-to-text/';
	properties: INodeProperties[] = [
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			required: true,
			default: '',
		},
	];
	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: { headers: { Authorization: '=Bearer {{$credentials.apiKey}}' } },
	};
	test: ICredentialTestRequest = {
		request: {
			method: 'POST',
			url: 'https://api.fonada.ai/v3/asr/transcribe',
			headers: { 'Content-Type': `multipart/form-data; boundary=${PROBE_BOUNDARY}` },
			body: makeProbeBody(),
			ignoreHttpStatusErrors: {
			ignore: true,
			except: [401, 403, 404, 408, 413, 415, 422, 429, 500, 502, 503, 504],
			},
			timeout: 15000,
		},
	};
}
