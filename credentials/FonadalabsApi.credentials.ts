import type {
	IAuthenticateGeneric,
	ICredentialTestFunction,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

const TEST_URL = 'https://api.fonada.ai/v3/asr/transcribe';
const UNSUPPORTED_LANGUAGE = 'n8n-credential-test';

function makeProbeAudio(): Buffer {
	const sampleRate = 8000;
	const samples = 800;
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

const testCredential: ICredentialTestFunction = async (credential) => {
	const key = credential.data?.apiKey;
	if (typeof key !== 'string' || !key.trim()) {
		return { status: 'Error', message: 'Enter a FonadaLabs API key' };
	}

	try {
		const form = new FormData();
		form.append('file', new Blob([new Uint8Array(makeProbeAudio())], { type: 'audio/wav' }), 'n8n-credential-test.wav');
		form.append('language_id', UNSUPPORTED_LANGUAGE);
		const response = await fetch(TEST_URL, {
			method: 'POST',
			headers: { Authorization: `Bearer ${key.trim()}` },
			body: form,
			signal: AbortSignal.timeout(15000),
		});
		if (response.status === 400) {
			return { status: 'OK', message: 'FonadaLabs accepted the API key' };
		}
		if (response.status === 401 || response.status === 403) {
			return { status: 'Error', message: 'FonadaLabs rejected the API key' };
		}
		return { status: 'Error', message: `FonadaLabs credential check returned HTTP ${response.status}` };
	} catch {
		return { status: 'Error', message: 'Could not reach FonadaLabs to verify the API key' };
	}
};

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
	test = testCredential;
}
