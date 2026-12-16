# n8n-nodes-fonadalabs

An n8n community node for FonadaLabs ASR and TTS. It transcribes audio into timed transcript chunks and generates MP3 speech from text.

## Installation

Install `n8n-nodes-fonadalabs` through **Settings → Community Nodes** in a self-hosted n8n instance. See the [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

Create a **FonadaLabs API** credential and enter your FonadaLabs API key. The credential test sends a synthetic WAV with an unsupported language code. FonadaLabs rejects unsupported languages before charging credits; an accepted key receives that validation response, while an invalid key receives an authentication error. Keep the key in n8n credentials, not in workflow parameters.

## Operations

For ASR, choose **Audio → Transcribe**. For **Binary Upload**, set **Binary Property** to the property containing the audio file, usually `data`. An upstream Read/Write Files from Disk or HTTP Request node can supply it. For **Audio URL**, supply a publicly accessible HTTP(S) audio URL. Set **Language** to the language ID expected by FonadaLabs; the default is `en`.

The node posts the file to `https://api.fonada.ai/v3/asr/transcribe` and returns the service response, including `text`, `audio_duration_s`, `num_chunks`, and `transcript_chunks` when supplied. Long files are processed by the FonadaLabs API; the node does not invent segment timestamps. To use a webhook, connect Webhook → FonadaLabs ASR and use the webhook's binary `data` property.

For TTS, add the **FonadaLabs** node and choose **Speech → Generate**. Supply the text, a FonadaLabs voice Share ID, and a language. The node sends a form-encoded request to Klone V2 Flash at `https://api.fonada.ai/v1/voice-clone/chunks` and returns the generated MP3 in the `data` binary property. Connect it to a node that saves or sends binary data. Text is limited to 5000 characters per item. The API key is reused from the FonadaLabs credential.

## Webhook TTS test

Import [`examples/webhook-tts.json`](examples/webhook-tts.json) into the local `n8n-node dev` instance and attach a FonadaLabs API credential to the speech node. The installed node type is `n8n-nodes-fonadalabs.fonadalabs`. Existing workflows using the separately published `n8n-nodes-fonadalabs.fonadalabsTts` type must replace that node with **FonadaLabs → Speech → Generate** and reattach its credential. On the workflow canvas, click **Execute workflow** (the full workflow, not **Execute step** on the Webhook node), then copy the Webhook node's test URL. Send a POST with JSON `{"text":"Hello from n8n","share_id":"YOUR_VOICE_SHARE_ID","language":"en"}`. The webhook returns an MP3; the Respond to Webhook node reads the TTS node's `data` binary property. For example:

```bash
curl -X POST "http://localhost:5678/webhook-test/fonadalabs-tts-test" \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello from n8n","share_id":"YOUR_VOICE_SHARE_ID","language":"en"}' \
  -o fonadalabs-speech.mp3
```

Use the test URL shown by your Webhook node if it differs.

## Voice bot example

Import [`examples/voice-bot-webhook.json`](examples/voice-bot-webhook.json) for a one-turn Webhook → ASR → Gemini → TTS → MP3 response workflow. Attach FonadaLabs credentials to both actions, set the Gemini credential, and replace the example voice Share ID. A companion [live browser client](examples/live-voice-bot/README.md) demonstrates microphone turn detection, interruption of reply playback, and microphone pause/resume. The browser client is a local example and is not included in the published npm package.

## Compatibility

Built with `@n8n/node-cli` 0.58.6. TTS was tested in the local n8n development UI with a short text input and produced playable MP3 audio. ASR previously transcribed an 8.9-second MP3 and a 22-minute MP3 in local workflows; re-test ASR and TTS after installing the published package.

## Resources

- [FonadaLabs documentation](https://docs.fonada.ai)
- [n8n community node documentation](https://docs.n8n.io/integrations/community-nodes/)

## Version history

- 0.2.1: Consolidate ASR and TTS into one FonadaLabs node with Audio and Speech resources. Existing ASR workflows keep the `fonadalabs` node type; workflows using the old standalone TTS type need migration.

- 0.2.0: Add a separate FonadaLabs TTS node with MP3 binary output.
- 0.1.0: Initial ASR transcription node with binary and URL inputs.
