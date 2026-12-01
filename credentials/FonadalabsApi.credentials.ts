import type {
	IAuthenticateGeneric,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

function makeProbeAudio(): Buffer {
	const sampleRate = 8000;
	const samples = sampleRate;
	const dataSize = samples * 2;
	const wav = Buffer.alloc(44 + dataSize);
	wav.write('RIFF', 0);
	wav.writeUInt32LE(36 + dataSize, 4);
	wav.write('WAVEfmt ', 8);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt16LE(1, 20);
	wav.writeUInt16LE(1, 22);
	wav.writeUInt32LE(sampleRate, 24);
	wav.writeUInt32LE(sampleRate * 2, 28);
	wav.writeUInt16LE(2, 32);
	wav.writeUInt16LE(16, 34);
	wav.write('data', 36);
	wav.writeUInt32LE(dataSize, 40);
	for (let index = 0; index < samples; index++) {
		wav.writeInt16LE(Math.round(1000 * Math.sin((2 * Math.PI * 440 * index) / sampleRate)), 44 + index * 2);
	}
	return wav;
}

function makeProbeForm(): FormData {
	const form = new FormData();
	form.append('file', new Blob([new Uint8Array(makeProbeAudio())], { type: 'audio/wav' }), 'n8n-credential-test.wav');
	form.append('language_id', 'en');
	return form;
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
			body: makeProbeForm(),
			timeout: 15000,
		},
	};
}
