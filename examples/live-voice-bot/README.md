# Live voice bot example

This is a local browser client for the published FonadaLabs n8n nodes. It keeps the microphone open, detects turns from speech and silence, lets the user pause the microphone, and stops reply playback when the user speaks again. The Node server converts browser-recorded WebM/Ogg audio to 16 kHz mono MP3 and relays each completed turn to n8n. It is an example client, not part of the npm package.

## Run locally

1. Install ``n8n-nodes-fonadalabs@0.2.1`` in a self-hosted n8n instance.
2. Import [`../voice-bot-webhook.json`](../voice-bot-webhook.json). Set the FonadaLabs and Gemini credentials, replace `YOUR_VOICE_SHARE_ID`, and publish the workflow.
3. Confirm the production webhook URL. The default below assumes n8n listens on port 5682.
4. Install Node.js 20+ and `ffmpeg`, then run:

   ```bash
   N8N_WEBHOOK_URL=http://127.0.0.1:5682/webhook/fonadalabs-voice-bot \
     node examples/live-voice-bot/server.mjs
   ```

5. Open <http://localhost:8787>, enable the microphone, and stay quiet for the initial background-noise calibration. Use headphones if the bot's playback activates the microphone.

The n8n **test** webhook works for one request after you click **Execute workflow**. Publish the workflow and use the **production** `/webhook/` URL for repeated turns.

## Controls and timing

- **Pause microphone** stops the browser's microphone tracks. Resume requests access again and recalibrates background noise.
- **Speech sensitivity** raises or lowers the sound threshold. Set it to Low if background sounds cause false turns.
- **Turn detection** ends a turn after 0.65 seconds of silence for quick conversation or 1.4 seconds for longer answers. There is no 20-second cutoff. The client rejects recordings over 10 MiB; the server also rejects requests over 12 MiB.
- The log reports total request time and `Server-Timing` values for conversion and n8n. Inspect the n8n execution for ASR, LLM, and TTS timings.

## Scope and production work

The browser can stop playback immediately when speech begins, but aborting its HTTP request does not cancel an n8n execution already running. The imported Basic LLM Chain does not store conversation history. This example also has no user authentication, persistent sessions, or public HTTPS deployment. Keep the local proxy bound to loopback.

For a user-facing service, deploy an authenticated HTTPS client and backend, add session-scoped conversation memory, protect the webhook, and measure turn-detection delay plus ASR/LLM/TTS timings under load. For lower latency and cancellation during generation, use a session server with streaming ASR, LLM, and TTS rather than a single batch n8n webhook. Long recordings and uploaded files need a separate ASR-only chunking flow that checks each encoded chunk's size, combines transcript offsets, and invokes the LLM once after transcription.
