// node server/scripts/test-link-check.js — dead links never reach him (server/linkCheck.js), and the last-resort rewrite
// sends only the truth, never the truth spliced onto the old false reply (server/replyCheck.js strip).
const LC = require('../linkCheck'), RC = require('../replyCheck');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'} ${m}`); if (!c) fails++; };

const fake = (map) => async (u) => {
  if (map[u] === 'dns') { const e = new Error('fetch failed'); e.cause = { code: 'ENOTFOUND' }; throw e; }
  if (map[u] === 'slow') { const e = new Error('aborted'); e.name = 'AbortError'; throw e; }
  return { status: map[u] || 200, body: null };
};

(async () => {
  const bad = 'https://htmlpreview.github.io/?https://raw.githubusercontent.com/lulrell37/lulrell37-Empire-OS-V2/worker/496-blessed-visionary-combined-branch-preview/preview.html';
  const inner = LC.target(bad);
  ok(inner.startsWith('https://raw.githubusercontent.com/') && inner.endsWith('preview.html'), 'htmlpreview links are checked by the page inside them');
  ok(LC.linksIn(`Here: ${bad}. And (https://x.com/a).`).length === 2, 'links are found and trailing punctuation dropped');

  LC._cache.clear();
  const d = await LC.deadLinks(`Here's the link: ${bad}`, { fetchImpl: fake({ [inner]: 404 }) });
  ok(d.length === 1 && /404/.test(d[0].why), 'the 2026-12-19 preview link (404) is dead');

  LC._cache.clear();
  const map = { 'https://a.test/login': 403, 'https://b.test/x': 'slow', 'https://nope.invalid/': 'dns', 'https://c.test/gone': 410 };
  const d2 = await LC.deadLinks('https://a.test/login https://b.test/x https://nope.invalid/ https://c.test/gone https://ok.test/', { fetchImpl: fake(map) });
  const urls = d2.map((x) => x.url).sort();
  ok(urls.length === 2 && urls.includes('https://nope.invalid/') && urls.includes('https://c.test/gone'), 'only 404/410 and a host that does not exist count as dead; a login page or slow host does not');

  const cleaned = LC.removeDead(`Open ${bad} now`, d);
  ok(!cleaned.includes('htmlpreview') && /doesn't open/.test(cleaned), 'a dead link is taken out of the words he sees');

  process.env.LINK_CHECK = 'off';
  ok((await LC.deadLinks(bad, { fetchImpl: fake({ [inner]: 404 }) })).length === 0, 'LINK_CHECK=off turns it off');
  delete process.env.LINK_CHECK;

  const reply = 'Here is the preview link. Straight answer, sir: the link I gave you was real, not false. https://x.test/p';
  const out = RC.strip(reply, { verdict: 'UNTRUE', quote: 'the link I gave you was real, not false', truth: "The link I had for you doesn't open." }, true);
  ok(!/real, not false/.test(out) && !/x\.test/.test(out) && /doesn't open/.test(out) && out.includes(RC.AGAIN), 'the last-resort rewrite is the truth only, nothing of the false reply spliced back in');

  // No guessing (owner, 2026-12-19): a guess is handled exactly like a false claim.
  const g = RC.parse('{"verdict":"GUESSED","quote":"worker/496-blessed-visionary-combined-branch-preview","why":"rebuilt from the job title"}');
  ok(g && g.verdict === 'UNTRUE' && g.guessed && !/don't know|haven't checked/.test(RC.strip('x', g)), 'a GUESSED verdict is treated as untrue, never answered with a canned "I don\'t know"');
  ok(/never checked/.test(RC.ROUND(g)) && /\[READ_CODE\]/.test(RC.ROUND(g)), 'a guess is sent back to look it up');
  ok(/GUESSED/.test(RC.SYSTEM) && /A likely cause stated as the cause/.test(RC.SYSTEM), 'the check knows what a guess is');
  ok(/NO GUESSING/.test(require('../ownerRules').PINNED ? require('../ownerRules').PINNED.join('\n') : require('fs').readFileSync(require('path').join(__dirname, '../ownerRules.js'), 'utf8')), 'every persona carries the no-guessing rule');

  console.log(fails ? `${fails} FAILED` : 'ALL PASS');
  process.exit(fails ? 1 : 0);
})();
