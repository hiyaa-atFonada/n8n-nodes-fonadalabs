import {
	NodeConnectionTypes,
	NodeOperationError,
	type IExecuteFunctions,
	type INodeExecutionData,
	type INodeType,
	type INodeTypeDescription,
} from 'n8n-workflow';

export class FonadalabsTts implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'FonadaLabs TTS',
		name: 'fonadalabsTts',
		icon: { light: 'file:fonadalabs.svg', dark: 'file:fonadalabs.dark.svg' },
		group: ['transform'],
		version: 1,
		description: 'Generate speech with FonadaLabs TTS',
		defaults: { name: 'FonadaLabs TTS' },
		subtitle: '={{$parameter["operation"]}}',
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'fonadalabsApi', required: true }],
		properties: [
			{ displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, options: [{ name: 'Generate', value: 'generate', action: 'Generate speech', description: 'Generate an MP3 from text with Klone V2 Flash' }], default: 'generate' },
			{ displayName: 'Text', name: 'text', type: 'string', typeOptions: { rows: 4 }, required: true, default: '', description: 'Text to synthesize (1–5000 characters)' },
			{ displayName: 'Voice Share ID', name: 'shareId', type: 'string', required: true, default: '', description: 'Share ID of the FonadaLabs voice' },
			{ displayName: 'Language', name: 'language', type: 'options', required: true, options: [{ name: 'Bengali', value: 'bn' }, { name: 'English', value: 'en' }, { name: 'Gujarati', value: 'gu' }, { name: 'Hindi', value: 'hi' }, { name: 'Kannada', value: 'kn' }, { name: 'Malayalam', value: 'ml' }, { name: 'Marathi', value: 'mr' }, { name: 'Odia', value: 'or' }, { name: 'Punjabi', value: 'pa' }, { name: 'Tamil', value: 'ta' }, { name: 'Telugu', value: 'te' }, { name: 'Urdu', value: 'ur' }], default: 'hi' },
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const output: INodeExecutionData[] = [];
		for (let index = 0; index < items.length; index++) {
			try {
				if (this.getNodeParameter('operation', index) !== 'generate') throw new NodeOperationError(this.getNode(), 'Unsupported operation', { itemIndex: index });
				const text = (this.getNodeParameter('text', index) as string).trim();
				const shareId = (this.getNodeParameter('shareId', index) as string).trim();
				const language = this.getNodeParameter('language', index) as string;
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
				output.push({ json: { model: 'klone_v2_flash', language, bytes: audio.length }, binary: { data: binary }, pairedItem: { item: index } });
			} catch (error) {
				if (!this.continueOnFail()) throw new NodeOperationError(this.getNode(), error instanceof Error ? error : String(error), { itemIndex: index });
				output.push({ json: { error: error instanceof Error ? error.message : String(error) }, pairedItem: { item: index } });
			}
		}
		return [output];
	}
}
