// The app posts the watch's daily summaries here (POST /health/daily, behind the server's
// bearer auth in index.js); GET /health/daily?date= reads them back. Summaries only: the
// route drops anything that isn't a known daily field. node server/scripts/test-health-data.js.
const express = require('express');
const hd = require('../healthData');

const r = express.Router();

r.post('/daily', async (req, res) => {
  try {
    const out = await hd.ingest(req.body || {});
    res.json({ ok: true, ...out });
  } catch (e) {
    const bad = /must be a list/.test(e.message);
    if (!bad) console.error(`haven health sync failed: ${e.message}`);
    res.status(bad ? 400 : 500).json({ error: e.message });
  }
});

r.get('/daily', async (req, res) => {
  try { res.json({ text: await hd.healthText(String(req.query.date || '')), state: await hd.load() }); }
  catch (e) { console.error(`haven health sync failed: read: ${e.message}`); res.status(500).json({ error: e.message }); }
});

module.exports = r;
