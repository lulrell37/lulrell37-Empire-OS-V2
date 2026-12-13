// GET /etsy/callback — where Etsy sends him back after he taps Allow (OAuth 2.0 + PKCE). Public;
// safe because the single-use `state` + PKCE verifier saved by [ETSY_CONNECT] must match.
const express = require('express');
const router = express.Router();
const page = (ok, msg) => `<!doctype html><meta name=viewport content="width=device-width"><body style="font-family:sans-serif;background:#0b0b10;color:#eee;padding:2em;text-align:center"><h2>${ok ? '✅ Etsy connected' : '⚠️ Etsy did not connect'}</h2><p>${String(msg).replace(/[<>&]/g, '')}</p><p>You can close this and go back to Telegram.</p>`;
router.get('/callback', async (req, res) => {
  const etsy = require('./../etsy');
  const { code, state, error, error_description: why } = req.query;
  try {
    if (error) throw new Error(`${error}${why ? `: ${why}` : ''}`);
    if (!code || !state) throw new Error('no code from Etsy');
    const t = await etsy.exchange(String(code), String(state));
    // The connection already worked: a failing (or non-promise) notice must never turn into a "sign-in failed" alert.
    try { await require('./../talonAlerts').araNote(`🛍️ Etsy is connected${t.shop_name ? ` — shop ${t.shop_name}` : ''}. Sales will come through me and get logged as revenue; I never change a listing without your tap.`); } catch (e2) { console.error(`etsy failed: connected notice: ${etsy.scrub(e2.message)}`); }
    res.send(page(true, `Connected${t.shop_name ? ` to ${t.shop_name}` : ''}.`));
  } catch (e) {
    const m = etsy.scrub(e.message);
    console.error(`etsy failed: callback: ${m}`);
    require('./../loud').tellAra('etsy-callback', `Etsy sign-in failed: ${m}`);
    res.status(400).send(page(false, m));
  }
});
module.exports = router;
