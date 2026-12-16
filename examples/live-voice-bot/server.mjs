import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT || 8787);
const webhook = process.env.N8N_WEBHOOK_URL || 'http://127.0.0.1:5682/webhook/fonadalabs-voice-bot';
const page = await readFile(fileURLToPath(new URL('./index.html', import.meta.url)));

function readBody(request, maxBytes = 12 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on('data', (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error('Recording is too large (12 MB maximum)'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function toMp3(input) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn('ffmpeg', [
      '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
      '-ac', '1', '-ar', '16000', '-codec:a', 'libmp3lame', '-b:a', '64k',
      '-f', 'mp3', 'pipe:1',
    ]);
    const chunks = [];
    let error = '';
    const timeout = setTimeout(() => ffmpeg.kill('SIGKILL'), 30_000);
    ffmpeg.stdout.on('data', (chunk) => chunks.push(chunk));
    ffmpeg.stderr.on('data', (chunk) => { error += chunk.toString(); });
    ffmpeg.on('error', reject);
    ffmpeg.on('close', (code) => {
      clearTimeout(timeout);
      if (code === 0) resolve(Buffer.concat(chunks));
      else reject(new Error(`Audio conversion failed: ${error.slice(0, 300)}`));
    });
    ffmpeg.stdin.end(input);
  });
}

const server = createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(page);
    return;
  }
  if (request.method !== 'POST' || request.url !== '/turn') {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  try {
    const started = performance.now();
    const recording = await readBody(request);
    if (!recording.length) throw new Error('Empty recording');
    const mp3 = await toMp3(recording);
    const converted = performance.now();
    const form = new FormData();
    form.append('data', new Blob([mp3], { type: 'audio/mpeg' }), 'turn.mp3');
    const upstream = await fetch(webhook, { method: 'POST', body: form, signal: AbortSignal.timeout(180_000) });
    const body = Buffer.from(await upstream.arrayBuffer());
    const completed = performance.now();
    if (!upstream.ok) throw new Error(`n8n returned HTTP ${upstream.status}: ${body.toString('utf8').slice(0, 500)}`);
    const contentType = upstream.headers.get('content-type') || '';
    if (!contentType.includes('audio/')) throw new Error(`Expected audio from n8n; received ${contentType}: ${body.toString('utf8').slice(0, 500)}`);
    response.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
      'Server-Timing': `convert;dur=${(converted - started).toFixed(0)}, n8n;dur=${(completed - converted).toFixed(0)}`,
    });
    response.end(body);
  } catch (error) {
    if (!response.headersSent) {
      response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end(error instanceof Error ? error.message : String(error));
    }
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Live voice bot: http://localhost:${port}`);
  console.log(`n8n webhook: ${webhook}`);
});
