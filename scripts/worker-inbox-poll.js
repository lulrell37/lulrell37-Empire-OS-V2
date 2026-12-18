#!/usr/bin/env node
// Runs in the background for the whole worker job (worker.yml): every WORKER_INBOX_POLL_S (20) seconds it asks the
// server for new messages from J.A.R.V.I.S. ([WORKER_MESSAGE]) and appends them to $WORKER_INBOX_FILE. The Claude Code
// hook (scripts/worker-inbox-hook.js) hands that file to the job right after its next action, so his message reaches it
// within seconds instead of only between plan steps (owner, 2026-12-17: "give workers info immediately").
// Never prints the token; a failed poll is retried next round.
const fs = require('fs');
const url = String(process.env.EMPIRE_URL || '').replace(/\/+$/, '');
const token = process.env.WORKER_TOOLS_TOKEN || '';
const id = process.env.WORKER || '';
const file = process.env.WORKER_INBOX_FILE || '/tmp/worker-inbox.txt';
const every = (Number(process.env.WORKER_INBOX_POLL_S) || 20) * 1000;
if (!url || !token || !id) { console.error('worker inbox poll: EMPIRE_URL, WORKER and WORKER_TOOLS_TOKEN must be set'); process.exit(0); }
let fails = 0;
async function once() {
  try {
    const r = await fetch(`${url}/worker-inbox/${encodeURIComponent(id)}`, { headers: { 'x-worker-token': token }, signal: AbortSignal.timeout(15000) });
    if (r.status === 403) { console.error('worker inbox poll: token expired or revoked; stopping'); process.exit(0); }
    const body = await r.json().catch(() => ({}));
    if (r.ok && body.text) fs.appendFileSync(file, `${body.text}\n`);
    fails = 0;
  } catch (e) { if (++fails === 3) console.error(`worker inbox poll: ${e.message}`); }
}
(async () => { for (;;) { await once(); await new Promise((r) => setTimeout(r, every)); } })();
