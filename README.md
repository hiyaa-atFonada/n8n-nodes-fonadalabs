# n8n-nodes-fonadalabs

An n8n community node for FonadaLabs ASR. It transcribes audio and returns transcript text and timed transcript chunks from the FonadaLabs API.

## Installation

Install `n8n-nodes-fonadalabs` through **Settings → Community Nodes** in a self-hosted n8n instance. See the [n8n installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

## Credentials

Create a **FonadaLabs API** credential and enter your FonadaLabs API key. The credential test sends a tiny synthetic WAV with an unsupported language code. FonadaLabs rejects unsupported languages before charging credits; an accepted key receives that validation response, while an invalid key receives an authentication error. Keep the key in n8n credentials, not in workflow parameters.

## Operation

Choose **Audio → Transcribe**. For **Binary Upload**, set **Binary Property** to the property containing the audio file, usually `data`. An upstream Read/Write Files from Disk or HTTP Request node can supply it. For **Audio URL**, supply a publicly accessible HTTP(S) audio URL. Set **Language** to the language ID expected by FonadaLabs; the default is `en`.

The node posts the file to `https://api.fonada.ai/v3/asr/transcribe` and returns the service response, including `text`, `audio_duration_s`, `num_chunks`, and `transcript_chunks` when supplied. Long files are processed by the FonadaLabs API; the node does not invent segment timestamps. To use a webhook, connect Webhook → FonadaLabs ASR and use the webhook's binary `data` property.

## Compatibility

Built with `@n8n/node-cli` 0.58.6 and tested locally with n8n 2.46.1. An 8.9-second MP3 and a 22-minute MP3 were transcribed in local workflows before packaging changes. Re-test a binary upload after installing a release.

## Resources

- [FonadaLabs documentation](https://docs.fonada.ai)
- [n8n community node documentation](https://docs.n8n.io/integrations/community-nodes/)

## Version history

- 0.1.0: Initial ASR transcription node with binary and URL inputs.
