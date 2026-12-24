// A warning under a reply is plain words: no command tags, no instructions meant for the persona (server/forHim.js), for every persona;
// the persona itself still gets the full instruction for its second go. Whole turns, with the model and Drive stubbed.
const Module = require('module'); process.env.ARA_DEEP = 'off'; process.env.ARA_ASSISTANT = 'off'; process.env.DATABASE_URL ||= 'postgres://x:x@127.0.0.1:1/x';
const S = { script: [], prompts: [] }; const load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db' || req === '../db') return { query: async () => ({ rows: [] }), pool: { query: async () => ({ rows: [] }) }, init: async () => {} };
  const m = load.call(this, req, parent, ...rest);
  if (req === './llm') return new Proxy(m, { get: (t, k) => (k === 'chatAs' ? async (a, b, c, msgs) => { S.prompts.push(String(msgs[msgs.length - 1].content)); return S.script.shift() || 'NOTHING'; } : k === 'claudeText' ? async () => 'NO' : t[k]) });
  if (req === './claimCheck') return new Proxy(m, { get: (t, k) => (k === 'file' ? async () => '' : t[k]) });
  return m;
};
const { plain } = require('../forHim'), T = require('../personaTools'), g = require('../google'), rt = require('../personaRuntime');
require('../intentJudge')._setAsk(async (sys, user, { spot }) => (spot === 'reply check' ? JSON.stringify({ verdict: 'OK' }) : 'NO'));
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) bad++; };
const clean = (t) => !/\[[A-Z_]{3,}|NOTE_REPLACE|REPLACE_NOTE_ALL|\b[A-Z]+_[A-Z_]+\b/.test(t);
(async () => {
  const raw = T.shrinkWarn('Book Report — Zero to One', 'x'.repeat(5000), 'short');
  ok(/NOTE_REPLACE/.test(raw) && /READ_NOTE/.test(raw), 'the persona is still told how to do it right');
  let p = plain(raw); ok(clean(p) && /Book Report — Zero to One/.test(p) && /exactly as it was/.test(p), p);
  for (const [w, has] of [
    [`NOTE_REPLACE: "a; b — c" isn't in "Scene" — the note is unchanged; [READ_NOTE] it and quote the text exactly`, /Scene.*exactly as it was/],
    ['TRADE_CLOSE not run — trade orders go through T.A.L.O.N. ([RELAY_TO: talon | …])', /^trade close not run — trade orders go through T\.A\.L\.O\.N\.$/],
    [require('../followThrough').CONDITIONAL_WARN, /No trade was placed/],
    ['S.A.G.E.: Haven said they get a piece but it was NOT sent, so it did not run — tell Mr. Burrus this piece is missing', /did not run$/],
    ['CREATE_EVENT failed — invalid_grant', /^create event failed — invalid_grant$/],
    ['use [NOTE_REPLACE: a | b]', /didn't go through/], ['', /^$/],
    ['"Plan" is NOT in Drive (timeout) — created in the app\'s Notes instead', /^"Plan" is NOT in Drive \(timeout\) — created in the app's Notes instead$/],
    ['the link [README](https://x.com/A_B) does not open: 404', /\[README\]\(https:\/\/x\.com\/A_B\)/]]) { p = plain(w); ok(has.test(p) && (/README/.test(w) || clean(p)), `${w.slice(0, 50)} → ${p}`); }
  // whole turns
  const long = 'Zero to One. '.repeat(200), file = { id: 'z', name: 'Zero to One.md', mimeType: 'text/markdown', text: long };
  g.driveFindByName = async () => file; g.driveFile = async () => file; g.driveRawText = async () => file.text;
  g.driveUpdate = async ({ content }) => { file.text = content; }; g.saveDriveNote = async (t, c) => { file.text = c; return { name: file.name, id: 'z' }; };
  for (const id of ['stephanie', 'ara', 'haven', 'selene', 'scribe', 'atlas', 'jarvis']) {
    S.script = ['Here is where that note stands. [NOTE_REPLACE: Zero to One | words that are not in it ==> P.E.A.T.A.]']; S.prompts = [];
    const r = await rt.runPersonaTurn(id, 'add PEATA to my Zero to One note', async () => {});
    ok(file.text === long && /⚠️ I didn't change your note/.test(r.footer) && clean(r.footer), `${id}: ${r.footer.replace(/\n/g, ' / ')}`);
    ok(S.prompts.some((x) => /NOTE_REPLACE/.test(x) && /did not go through/.test(x)), `${id} got the full instruction for a second go`);
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
