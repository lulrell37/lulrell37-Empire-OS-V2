// The app's whisper-1 call through /ai/openai goes straight to OpenAI: no Groq or ElevenLabs reroute (owner, 2026-11-28),
// and its success is logged to the transcription usage log. (File name kept from the Groq era.)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../routes/ai.js'), 'utf8');
const code = src.replace(/\/\/.*$/gm, '');
assert.ok(!/groqFirst|swapModel|scribeFirst|api\.groq\.com|scribeTry|GROQ_API_KEY/.test(code), 'no Groq / Scribe reroute left in routes/ai.js');
assert.ok(/v1\/audio\/transcriptions/.test(code) && /isStt/.test(code), 'the transcription route is still recognised');
assert.ok(/record\(\{ provider: 'openai', job: 'app voice'/.test(code), 'app voice success is logged');
// the app's own request still targets whisper-1 on /ai/openai (no APK change)
const app = fs.readFileSync(path.join(__dirname, '../../src/services/aiService.js'), 'utf8');
assert.ok(/audio\/transcriptions/.test(app) && /whisper-1/.test(app));
// the router still loads
try { require('../routes/ai'); } catch (e) { if (!/Cannot find module 'express'/.test(e.message)) throw e; console.log('skip router load (express not installed here)'); }
console.log('app voice (OpenAI only): all checks passed');
