// ElevenLabs creative sign-in (server/elevenCreative.js). Public: GET /elevencreative/client.json is the OAuth
// client metadata document ElevenLabs reads; GET /elevencreative/callback is where it sends him back after Allow.
// Safe because the single-use `state` + PKCE verifier saved by [ELEVEN_CONNECT] must match.
const express = require('express');
const router = express.Router();
const page = (ok, msg) => `<!doctype html><meta name=viewport content="width=device-width"><body style="font-family:sans-serif;background:#0b0b10;color:#eee;padding:2em;text-align:center"><h2>${ok ? '✅ ElevenLabs creative connected' : '⚠️ ElevenLabs did not connect'}</h2><p>${String(msg).replace(/[<>&]/g, '')}</p><p>You can close this and go back to Telegram.</p>`;
router.get('/client.json', (req, res) => res.json(require('./../elevenCreative').clientDocument()));
router.get('/callback', async (req, res) => {
  const ec = require('./../elevenCreative');
  const { code, state, error, error_description: why } = req.query;
  try {
    if (error) throw new Error(`${error}${why ? `: ${why}` : ''}`);
    if (!code || !state) throw new Error('no code from ElevenLabs');
    await ec.exchange(String(code), String(state));
    try { await require('./../talonAlerts').araNote('🎬 ElevenLabs creative is connected: images, video and ads are available. Every video or ad still waits on your Confirm tap.'); } catch (e2) { console.error(`eleven creative failed: connected notice: ${ec.scrub(e2.message)}`); }
    res.send(page(true, 'Connected.'));
  } catch (e) {
    const m = ec.scrub(e.message);
    console.error(`eleven creative failed: callback: ${m}`);
    require('./../loud').tellAra('eleven-callback', `ElevenLabs creative sign-in failed: ${m}`);
    res.status(400).send(page(false, m));
  }
});
module.exports = router;
