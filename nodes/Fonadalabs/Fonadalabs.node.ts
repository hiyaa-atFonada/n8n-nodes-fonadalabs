import {
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

export class Fonadalabs implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FonadaLabs',
		name: 'fonadalabs',
		// Preserve the supplied brand asset byte-for-byte, including its background.
		// eslint-disable-next-line n8n-nodes-base/node-class-description-icon-not-svg
		icon: { light: 'file:fonadalabs.png', dark: 'file:fonadalabs.png' },
		group: ['transform'],
		version: 1,
		description: 'Transcribe audio and generate speech with FonadaLabs',
		defaults: { name: 'FonadaLabs' },
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fonadalabsApi', required: true }],
		properties: [
			{ displayName: 'Resource', name: 'resource', type: 'options', noDataExpression: true, options: [{ name: 'Audio', value: 'audio' }, { name: 'Speech', value: 'speech' }], default: 'audio' },
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, displayOptions: { show: { resource: ['audio'] } }, options: [{ name: 'Transcribe', value: 'transcribe', action: 'Transcribe audio', description: 'Transcribe audio and return timed chunks' }], default: 'transcribe' },
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, displayOptions: { show: { resource: ['speech'] } }, options: [{ name: 'Generate', value: 'generate', action: 'Generate speech', description: 'Generate an MP3 from text with Klone V2 Flash' }], default: 'generate' },
			{ displayName: 'Input Type', name: 'inputType', type: 'options', required: true, displayOptions: { show: { resource: ['audio'] } }, options: [{ name: 'Audio URL', value: 'url' }, { name: 'Binary Upload', value: 'binary' }], default: 'binary' },
			{ displayName: 'Audio URL', name: 'audioUrl', type: 'string', default: '', required: true, displayOptions: { show: { resource: ['audio'], inputType: ['url'] } } },
			{ displayName: 'Binary Property', name: 'binaryProperty', type: 'string', default: 'data', required: true, displayOptions: { show: { resource: ['audio'], inputType: ['binary'] } } },
			{ displayName: 'Language', name: 'language', type: 'string', required: true, default: 'en', displayOptions: { show: { resource: ['audio'] } } },
			{ displayName: 'Text', displayOptions: { show: { resource: ['speech'] } }, name: 'text', type: 'string', typeOptions: { rows: 4 }, required: true, default: '', description: 'Text to synthesize (1–5000 characters)' },
			{ displayName: 'Voice Share ID', displayOptions: { show: { resource: ['speech'] } }, name: 'shareId', type: 'string', required: true, default: '', description: 'Share ID of the FonadaLabs voice' },
			{ displayName: 'Language', displayOptions: { show: { resource: ['speech'] } }, name: 'speechLanguage', type: 'options', required: true, options: [{ name: 'Bengali', value: 'bn' }, { name: 'English', value: 'en' }, { name: 'Gujarati', value: 'gu' }, { name: 'Hindi', value: 'hi' }, { name: 'Kannada', value: 'kn' }, { name: 'Malayalam', value: 'ml' }, { name: 'Marathi', value: 'mr' }, { name: 'Odia', value: 'or' }, { name: 'Punjabi', value: 'pa' }, { name: 'Tamil', value: 'ta' }, { name: 'Telugu', value: 'te' }, { name: 'Urdu', value: 'ur' }], default: 'hi' },
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];
		for (let index = 0; index < items.length; index++) {
			try {
				const resource = this.getNodeParameter('resource', index) as string;
				if (resource === 'speech' && this.getNodeParameter('operation', index) === 'generate') {
					output.push(await generateSpeech.call(this, index));
					continue;
				}
				if (resource !== 'audio' || this.getNodeParameter('operation', index) !== 'transcribe') throw new NodeOperationError(this.getNode(), 'Unsupported resource or operation', { itemIndex: index });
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

async function generateSpeech(this: IExecuteFunctions, index: number): Promise<INodeExecutionData> {
	if (this.getNodeParameter('operation', index) !== 'generate') throw new NodeOperationError(this.getNode(), 'Unsupported operation', { itemIndex: index });
				const text = (this.getNodeParameter('text', index) as string).trim();
	const shareId = (this.getNodeParameter('shareId', index) as string).trim();
	const language = this.getNodeParameter('speechLanguage', index) as string;
	if (!text || text.length > 5000) throw new NodeOperationError(this.getNode(), 'Text must contain 1–5000 characters', { itemIndex: index });
	if (!shareId) throw new NodeOperationError(this.getNode(), 'Voice Share ID is required', { itemIndex: index });
	const body = new URLSearchParams({ model: 'klone_v2_flash', share_id: shareId, text, language, output_audio_codec: 'mp3' });
	const response: unknown = await this.helpers.httpRequestWithAuthentication.call(this, 'fonadalabsApi', {
		method: 'POST',
		url: 'https://api.fonada.ai/v1/voice-clone/chunks',
		headers: { Accept: 'audio/mpeg', 'Content-Type': 'application/x-www-form-urlencoded' },
		body,
		encoding: 'arraybuffer',
		timeout: 240000,
	});
	const audio = Buffer.isBuffer(response) ? response : response instanceof ArrayBuffer ? Buffer.from(response) : response instanceof Uint8Array ? Buffer.from(response) : null;
	if (!audio?.length) throw new NodeOperationError(this.getNode(), 'FonadaLabs returned no MP3 audio', { itemIndex: index });
	const binary = await this.helpers.prepareBinaryData(audio, 'fonadalabs-speech.mp3', 'audio/mpeg');
	return { json: { model: 'klone_v2_flash', language, bytes: audio.length }, binary: { data: binary }, pairedItem: { item: index } };
}
