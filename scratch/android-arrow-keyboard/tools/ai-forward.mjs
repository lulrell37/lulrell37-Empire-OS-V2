// For tests from a code job: http://127.0.0.1:8099 on this machine -> the live Empire OS AI route, through the job's own token.
// Then `adb reverse tcp:8099 tcp:8099`, and connect the keyboard to http://127.0.0.1:8099 with any key.
import http from 'http';
const { EMPIRE_URL: U, WORKER: W, WORKER_TOOLS_TOKEN: T } = process.env;
http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c;
  try {
    const a = await fetch(`${U}/worker-api/${W}${q.url}`, { method: q.method, headers: { 'x-worker-token': T, 'x-worker': W, 'content-type': 'text/plain' }, body: q.method === 'GET' ? undefined : b });
    const t = await a.text(); console.log(q.method, q.url, a.status, t.length); r.writeHead(a.status, { 'content-type': 'application/json' }); r.end(t);
  } catch (e) { console.log(String(e)); r.writeHead(502); r.end('{}'); }
}).listen(8099, '127.0.0.1');
