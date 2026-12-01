import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type ICredentialsDecrypted,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

export class Fonadalabs implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FonadaLabs ASR',
		name: 'fonadalabs',
		icon: { light: 'file:fonadalabs.svg', dark: 'file:fonadalabs.dark.svg' },
		group: ['transform'],
		version: 1,
		description: 'Transcribe audio with FonadaLabs ASR',
		defaults: { name: 'FonadaLabs ASR' },
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fonadalabsApi', required: true, testedBy: 'fonadalabsApiTest' }],
		properties: [
			{ displayName: 'Resource', name: 'resource', type: 'options', noDataExpression: true, options: [{ name: 'Audio', value: 'audio' }], default: 'audio' },
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, displayOptions: { show: { resource: ['audio'] } }, options: [{ name: 'Transcribe', value: 'transcribe', action: 'Transcribe audio', description: 'Transcribe audio and return timed chunks' }], default: 'transcribe' },
			{ displayName: 'Input Type', name: 'inputType', type: 'options', options: [{ name: 'Audio URL', value: 'url' }, { name: 'Binary Upload', value: 'binary' }], default: 'binary' },
			{ displayName: 'Audio URL', name: 'audioUrl', type: 'string', default: '', required: true, displayOptions: { show: { inputType: ['url'] } } },
			{ displayName: 'Binary Property', name: 'binaryProperty', type: 'string', default: 'data', required: true, displayOptions: { show: { inputType: ['binary'] } } },
			{ displayName: 'Language', name: 'language', type: 'string', default: 'en' },
		],
	};

	methods = {
		credentialTest: {
			async fonadalabsApiTest(credential: ICredentialsDecrypted) {
				const key = credential.data?.apiKey;
				if (typeof key !== 'string' || !key.trim()) {
					return { status: 'Error' as const, message: 'Enter a FonadaLabs API key' };
				}
				return { status: 'OK' as const, message: 'API key saved. Run a transcription to verify access.' };
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];
		for (let index = 0; index < items.length; index++) {
			try {
				const inputType = this.getNodeParameter('inputType', index) as string;
				const language = (this.getNodeParameter('language', index) as string).trim();
				let audio: Buffer;
				let filename = 'audio.mp3';
				let contentType = 'audio/mpeg';
				if (inputType === 'binary') {
					const property = (this.getNodeParameter('binaryProperty', index) as string).trim();
					const binary = items[index].binary?.[property];
					if (!binary) throw new NodeOperationError(this.getNode(), `Binary property '${property}' was not found`, { itemIndex: index });
					audio = await this.helpers.getBinaryDataBuffer(index, property);
					filename = binary.fileName ?? filename;
					contentType = binary.mimeType ?? contentType;
				} else {
					const audioUrl = (this.getNodeParameter('audioUrl', index) as string).trim();
					if (!/^https?:\/\//i.test(audioUrl)) throw new NodeOperationError(this.getNode(), 'Audio URL must start with http:// or https://', { itemIndex: index });
					const downloaded = await this.helpers.httpRequest({ method: 'GET', url: audioUrl, encoding: 'arraybuffer' });
					audio = Buffer.from(downloaded as ArrayBuffer);
					filename = new URL(audioUrl).pathname.split('/').pop() || filename;
				}
				if (!audio.length) throw new NodeOperationError(this.getNode(), 'Audio file is empty', { itemIndex: index });
				if (!language) throw new NodeOperationError(this.getNode(), 'Language is required', { itemIndex: index });
				const form = new FormData();
				form.append('file', new Blob([new Uint8Array(audio)], { type: contentType }), filename);
				form.append('language_id', language);
				const response: unknown = await this.helpers.httpRequestWithAuthentication.call(this, 'fonadalabsApi', {
					method: 'POST',
					url: 'https://api.fonada.ai/v3/asr/transcribe',
					body: form,
				});
				if (typeof response !== 'object' || response === null || Array.isArray(response)) throw new NodeOperationError(this.getNode(), 'Unexpected FonadaLabs response', { itemIndex: index });
				output.push({ json: response as IDataObject, pairedItem: { item: index } });
			} catch (error) {
				if (!this.continueOnFail()) throw new NodeOperationError(this.getNode(), error instanceof Error ? error : String(error), { itemIndex: index });
				output.push({ json: { error: error instanceof Error ? error.message : String(error) }, pairedItem: { item: index } });
			}
		}
		return [output];
	}
}
