#!/usr/bin/env node
// The live Empire server from a code worker's shell (server/workerApi.js): the same API Mr. Burrus's own token reaches.
//   node scripts/empire-api.js GET /diag                         logs, AI errors, restart reason
//   node scripts/empire-api.js GET '/chat/jarvis?limit=200'      any persona's conversation
//   node scripts/empire-api.js POST /memory/search '{"persona":"jarvis","query":"instagram login"}'
//   node scripts/empire-api.js GET '/workers/history?q=apk build'  what earlier workers tried
//   node scripts/empire-api.js GET '/sync/pull?since=0&tables=tasks'
//   node scripts/empire-api.js GET /drive/<file id> -o file.pdf   any Drive file (Docs/Sheets as PDF; add ?format=text)
// Reads EMPIRE_URL, WORKER and WORKER_TOOLS_TOKEN from the job. Prints the JSON (or writes -o FILE). Exit 1 on an error.
// Writes that act in the world (send, post, trade, redeploy, delete) are refused: use scripts/jarvis-tool.js tags for those.
const fs = require('fs');

async function main() {
  const url = String(process.env.EMPIRE_URL || '').replace(/\/+$/, '');
  const token = process.env.WORKER_TOOLS_TOKEN || '';
  const id = process.env.WORKER || process.env.WORKER_ID || '';
  if (!url || !token || !id) { console.error('empire-api: EMPIRE_URL, WORKER and WORKER_TOOLS_TOKEN must be set (the worker job sets them).'); process.exit(1); }
  const args = process.argv.slice(2);
  const oi = args.indexOf('-o'); const out = oi >= 0 ? args.splice(oi, 2)[1] : null;
  const [method0, route, body0] = args;
  const method = String(method0 || 'GET').toUpperCase();
  if (!route || !route.startsWith('/')) { console.error('empire-api: usage: empire-api.js GET /route [json body] [-o file]'); process.exit(1); }
  let body = body0;
  if (!body && !['GET', 'HEAD'].includes(method) && !process.stdin.isTTY) body = fs.readFileSync(0, 'utf8');
  const drive = route.match(/^\/drive\/([\w-]{20,})(\?.*)?$/);
  const target = drive ? `${url}/worker-files/${drive[1]}${drive[2] || ''}` : `${url}/worker-api/${encodeURIComponent(id)}${route}`;
  const r = await fetch(target, { method, headers: { 'x-worker-token': token, 'x-worker': id, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body || undefined });
  if (out) {
    if (!r.ok) { console.error(`empire-api: ${r.status} ${(await r.text()).slice(0, 300)}`); process.exit(1); }
    fs.writeFileSync(out, Buffer.from(await r.arrayBuffer())); console.log(`saved ${out}`); return;
  }
  const text = await r.text();
  let pretty = text; try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* not JSON */ }
  if (!r.ok) { console.error(`empire-api: ${r.status} ${pretty.slice(0, 2000)}`); process.exit(1); }
  console.log(pretty);
}
main().catch((e) => { console.error(`empire-api: ${e.message}`); process.exit(1); });
