// node server/scripts/test-game-ship.js — "push" when the finished work is the game's (owner, 2027-01-01). A game job has no branch in this project;
// the ship says so, names the update that waits and how it goes live, and everything else ships exactly as before.
const Module = require('module'), assert = require('assert'), settings = {}, load = Module._load;
Module._load = function (req, parent, ...rest) {
  if (req === './db') return { query: async () => ({ rows: [] }) };
  if (req === './syncStore') return { getSetting: async (k, f) => (k in settings ? settings[k] : f), setSetting: async (k, v) => { settings[k] = String(v); } };
  return load.call(this, req, parent, ...rest);
};
process.env.INTEGRATION_CHECK = 'off'; process.env.SHIP_COMBINE = 'off'; delete process.env.GITHUB_TOKEN;
const W = require('../workers'), G = require('../gameShip');
const GAME = 'Run bash scripts/game-code.sh, then follow JARVIS.md: this is a game change.';
const jobs = () => ({
  548: { id: '548', kind: 'code', title: 'Marches: shield', status: 'done', branch: 'worker/548-x', pushed: 'no commits', task: GAME, createdAt: 1 },
  563: { id: '563', kind: 'code', title: 'Skills system', status: 'done', branch: 'worker/563-x', pushed: 'no commits', task: GAME, createdAt: 2 },
  551: { id: '551', kind: 'code', title: 'Keyboard words', status: 'done', branch: 'worker/551-x', pushed: 'pushed `worker/551-x` (1 commit)', task: 'Fix the words', createdAt: 3 },
  582: { id: '582', kind: 'code', title: 'Both halves', status: 'done', branch: 'worker/582-x', pushed: 'pushed `worker/582-x` (3 commits)', task: GAME, createdAt: 4 },
  543: { id: '543', kind: 'code', title: 'Look at a key', status: 'done', branch: 'worker/543-x', pushed: 'no commits', task: 'Check access to empire-city-models', createdAt: 5 },
  572: { id: '572', kind: 'code', title: 'More weapons, GTA 6 basis', status: 'done', branch: 'worker/572-x', pushed: 'no commits', task: GAME, createdAt: 7 },
  583: { id: '583', kind: 'code', title: 'Ads round 12', status: 'done', branch: 'worker/583-x', pushed: 'pushed `worker/583-x` (1 commit)', task: 'ads', createdAt: 8 },
  570: { id: '570', kind: 'code', title: 'Photo upload', status: 'running', branch: 'worker/570-x', pushed: '', task: GAME, createdAt: 6 },
});
let merged = [], rel = 'ok', asked = 0, inMain = false;
const json = (x, status = 200) => ({ ok: status < 400, status, json: async () => x });
global.fetch = async (u) => {
  asked++;
  if (rel === 'down') throw new Error('network');
  if (/releases\/tags\/empire-city$/.test(u)) return json({ assets: ['empire-city.json', 'empire-city-next.json'].map((name) => ({ name, browser_download_url: 'https://x/' + name })) });
  if (/empire-city\.json$/.test(u)) return json({ version: '1' });
  if (/empire-city-next\.json$/.test(u)) return json({ version: '2027', from: rel === 'old' ? '0' : '1', words: 'shield, skills and the snow resort' });
  return json({}, 404);
};
const setup = (only) => {
  const all = jobs(); settings.workers = JSON.stringify(only ? Object.fromEntries(only.map((k) => [k, all[k]])) : all);
  settings.jarvis_lead = JSON.stringify({ seq: 30, items: [{ n: 9, title: 'Marches: shield', jobs: ['548'], status: 'built', pos: 1 }, { n: 12, title: 'Keyboard words', jobs: ['551'], status: 'built', pos: 2 }, { n: 14, title: 'Dropped', jobs: ['551'], status: 'dropped', pos: 4 }, { n: 13, title: 'No job yet', jobs: [], status: 'next', pos: 3 }] });
  merged = []; asked = 0; rel = 'ok';
  W._setDeps({ repo: () => ({ owner: 'o', repo: 'r' }), retryMs: 0, tell: async () => {}, gh: async (p, o = {}) => {
    if (/\/compare\//.test(p)) return { ahead_by: inMain ? 0 : 1, files: [{ filename: 'scratch/x.md' }] };
    if (/\/git\/ref\/heads\/main$/.test(p)) return { object: { sha: 'm0' } };
    if (/\/merges$/.test(p)) { merged.push(o.body.head); return { sha: 's' }; }
    return {};
  } });
};
const ship = (a) => W.tag('WORKER_SHIP', a);
(async () => {
  let n = 0; const ok = (c, m, x = '') => { assert.ok(c, `${m} :: ${String(x).slice(-900)}`); n++; console.log('PASS ' + m); };
  setup(); let o = await ship('548, 563');
  ok(/GAME WORK, NOT LOST/.test(o) && /#548/.test(o) && /#563/.test(o) && /version 2027/.test(o) && /snow resort/.test(o) && /publish 2027 --his-yes/.test(o), 'finished game jobs: what they are, which update waits, how it goes live', o);
  ok(!/no finished job/.test(o) && !merged.length, 'never "no finished job", and nothing is merged', o);
  ok(/IF he has not seen the list/.test(o), 'his yes still comes after the list', o);
  setup(); o = await ship('9'); ok(/#548/.test(o) && /GAME WORK/.test(o), 'a number from his own list finds its job', o);
  setup(); o = await ship('12'); ok(merged.includes('worker/551-x') && !/GAME WORK/.test(o) && !asked, 'an ordinary job ships as before, and the game is not asked about', o);
  setup(); o = await ship('551, 548'); ok(merged.join() === 'worker/551-x' && /merged/.test(o) && /GAME WORK/.test(o) && /#548/.test(o), 'one of each: the ordinary one ships, the game one is said', o);
  setup(); o = await ship('582'); ok(merged.includes('worker/582-x') && /GAME WORK/.test(o) && /#582/.test(o), 'a job with a half in each: its half here ships, its game half is said', o);
  setup(); o = await ship('548, 999'); ok(/NOTHING merged/.test(o) && /999/.test(o) && /GAME WORK/.test(o) && !merged.length, 'a number nobody knows still stops the push, and the game job is still said', o);
  setup(); o = await ship('551, 999'); ok(/NOTHING merged — no finished job or branch matches: 999\. Tell Mr\. Burrus before anything goes in\. A job leaves this list about a day after it ends, so this does NOT mean it was never done/.test(o) && !merged.length && !/GAME/.test(o), 'without a game job the old words stay', o);
  setup(['543']); o = await ship('543'); ok(/NOTHING merged|nothing to ship/.test(o) && !/GAME/.test(o), 'a job that only looked at the game project is not called game work', o);
  setup(['570']); o = await ship('570'); ok(!/GAME/.test(o), 'one still running is not called finished', o);
  setup(); o = await ship('13'); ok(!/GAME/.test(o) && !merged.length, 'a list item with no job is never guessed at', o);
  setup(['548', '563']); o = await ship('all'); ok(/GAME WORK/.test(o) && /#563/.test(o), '"all" with only game work finished', o);
  setup(['548', '551']); o = await ship('all'); ok(merged.join() === 'worker/551-x' && !/GAME/.test(o), '"all" with something to ship ships it', o);
  setup(); rel = 'down'; o = await ship('548'); ok(/could not be read just now/.test(o) && /NOT LOST/.test(o), 'GitHub not answering: said so, never "nothing waits"', o);
  setup(); rel = 'old'; o = await ship('548'); ok(/No game update is waiting/.test(o), 'an update made for an older game is not offered', o);
  setup(); o = await W.statusText(); ok(/548[\s\S]*game work: saved in the private game project/.test(o) && !/570[^\n]*game work: saved/.test(o), 'the job list says it too', o);
  setup(['551', '572']); o = await ship('551, 6'); ok(/NOTHING merged/.test(o) && !merged.length && !/GAME/.test(o), 'a bare number is never a piece of a title ("GTA 6"): the push still stops', o);
  setup(['551', '583']); o = await ship('Ads round 12'); ok(merged.join() === 'worker/583-x', 'a number inside a title is left alone, whatever his list says', o);
  setup(); o = await ship('14'); ok(!merged.length, 'something he dropped from his list is not shipped by its number', o);
  setup(); o = await ship('push 9 and 12'.replace('push ', '')); ok(merged.join() === 'worker/551-x' && /#548/.test(o), '"9 and 12" from his list: each finds its job', o);
  setup(); o = await ship('582, 999'); ok(/NOTHING merged/.test(o) && !merged.length, 'an unknown number stops the push with a job of both halves in it too', o);
  setup(); o = await ship('548, 582'); ok(merged.join() === 'worker/582-x' && /#548/.test(o) && /#582[^.]*worked on the game too/.test(o), 'both kinds together: each is said', o);
  // together with "a job that says itself it isn't finished" (unfinished.js): "all" is what is finished, in the game too
  const half = (ids, only) => { setup(only); const all = JSON.parse(settings.workers); for (const k of ids) Object.assign(all[k], { status: 'needs_you', partial: true }); settings.workers = JSON.stringify(all); };
  half(['563'], ['548', '563']); o = await ship('all'); ok(/GAME WORK, NOT LOST: #548[^#]*code is saved/.test(o) && /LEFT OUT because it is NOT finished: #563 "Skills system"/.test(o), '"all": the finished game job is offered, the unfinished one is left out and named', o);
  half(['563'], ['551', '563']); o = await ship('all'); ok(merged.join() === 'worker/551-x' && !/GAME WORK/.test(o) && /LEFT OUT because it is NOT finished: #563/.test(o), '"all" beside ordinary work: the same', o);
  half(['563'], ['563']); o = await ship('all'); ok(/^WORKER_SHIP: nothing to ship/.test(o) && !/his-yes/.test(o) && (o.match(/#563/g) || []).length === 1, '"all" with only an unfinished game job: nothing is offered, and it is named once', o);
  half(['563'], ['563']); o = await ship('563'); ok(/GAME WORK, NOT LOST/.test(o) && /NOT FINISHED by its own report: #563 "Skills system"\. Tell him that first/.test(o) && !/LEFT OUT/.test(o), 'an unfinished game job by its own number: what it is, and that it is not finished', o);
  half(['582']); o = await ship('582'); ok(merged.join() === 'worker/582-x' && /NOT FINISHED by its own report: #582/.test(o), 'an unfinished job with both halves, by its own number: ships as he said, and is called unfinished', o);
  setup(['548', '563']); o = await ship('548, 563'); ok(!/NOT FINISHED/.test(o), 'finished ones are never called unfinished', o);
  half(['551'], ['551', '583']); o = await ship('all, 12'); ok(merged.includes('worker/551-x') && merged.includes('worker/583-x') && !/LEFT OUT/.test(o), 'an unfinished one he names by its number on his list goes along and is not called left out', o);
  const plus = (id, x) => { const all = JSON.parse(settings.workers); all[id] = { ...all[id], ...x }; settings.workers = JSON.stringify(all); };
  half(['563'], ['563']); plus('590', { id: '590', kind: 'code', title: 'Skills system', status: 'done', branch: 'worker/563-x', pushed: 'no commits', task: GAME, createdAt: 9 }); o = await ship('all');
  ok(/#590/.test(o) && !/#563|LEFT OUT/.test(o), 'an unfinished game job finished since by a newer one on its branch is not called left out', o);
  half(['551'], ['551']); plus('590', { id: '590', kind: 'code', title: 'Words again', status: 'done', branch: 'worker/551-x', pushed: 'pushed `worker/551-x` (2 commits)', task: 'words', createdAt: 9 }); o = await ship('all');
  ok(merged.join() === 'worker/551-x' && !/LEFT OUT/.test(o), 'an ordinary one the same', o);
  half(['563'], ['551', '563']); o = await ship('all, 551'); ok(merged.join() === 'worker/551-x' && (o.match(/LEFT OUT[^.]*#563/g) || []).length === 1, '"all" beside a number still names the unfinished game job', o);
  half(['563'], ['551', '563']); o = await ship('all, 563'); ok(merged.join() === 'worker/551-x' && /NOT FINISHED by its own report: #563/.test(o) && !/LEFT OUT/.test(o), 'named beside "all": said once, not as left out', o);
  half(['563', '551'], ['551', '563', '583']); plus('563', { status: 'stopped' }); plus('551', { status: 'stopped' }); o = await ship('all'); ok(merged.join() === 'worker/583-x' && !/LEFT OUT/.test(o), 'one he stopped is not waiting for anything', o);
  half(['583'], ['551', '583']); plus('583', { title: 'Redo of 551 captions' }); o = await ship('551'); ok(merged.join() === 'worker/551-x', 'a number never ships an unfinished job that only has it in its title', o);
  half(['563'], ['551', '563']); o = await ship('551'); ok(merged.join() === 'worker/551-x' && !/LEFT OUT|#563/.test(o), 'one job by its number: nothing else is brought up', o);
  setup(['551', '563']); plus('563', { title: 'Show all skills', status: 'needs_you', partial: true }); o = await ship('Show all skills'); ok(!/LEFT OUT/.test(o) && /#563/.test(o), 'the word "all" inside a title is not "push all"', o);
  const job = (id, x) => plus(id, { id, kind: 'code', title: 'Job ' + id, status: 'done', pushed: 'pushed `x` (1 commit)', task: 'x', createdAt: 9, ...x });
  for (const [x, why] of [[{ purpose: 'rebase', status: 'failed' }, 'a failed conflict fix'], [{ purpose: 'rebase' }, 'a conflict fix'], [{ status: 'failed', pushed: 'no commits' }, 'a newer try that failed']]) { half(['551'], ['551', '583']); job('590', { branch: 'worker/551-x', ...x }); o = await ship('all'); ok(merged.join() === 'worker/583-x' && /LEFT OUT because it is NOT finished: #551/.test(o), `${why} on its branch never hides an unfinished job`, o); }
  setup(['551', '583']); job('590', { branch: 'worker/551-x', status: 'needs_you', partial: true }); o = await ship('all'); ok(merged.join() === 'worker/583-x' && /LEFT OUT[^.]*#590/.test(o), '"all" never takes unfinished work in through an older finished job on its branch', o);
  setup(['548', '551']); o = await W.ship('548', 'ara'); ok(/GAME WORK/.test(o) && /#548/.test(o), 'the same true answer when it is asked through A.R.A.', o);
  setup(['548']); o = await W.ship('all', 'ara'); ok(/^nothing to ship/.test(o), '"all" from her is still only hers', o);
  setup(['548', '563']); o = await ship('all, all'); ok(/GAME WORK/.test(o) && /#548/.test(o) && /#563/.test(o), 'two pushes folded into one', o);
  half(['563'], ['548', '563']); o = await ship('all, 563'); ok(/#548/.test(o) && /NOT FINISHED by its own report: #563/.test(o) && !/LEFT OUT/.test(o), '"all" beside an unfinished one: the finished one is said too', o);
  setup(['551', '563']); plus('551', { title: 'Skills text' }); o = await ship('skills'); ok(merged.join() === 'worker/551-x' && /GAME WORK, NOT LOST: #563/.test(o), 'a name both kinds carry: one ships, the game one is said', o);
  setup(['563']); o = await ship('worker/563-x'); ok(/GAME WORK/.test(o) && !merged.length, 'a game job by its branch name: never merged from here', o);
  setup(['563']); o = await ship('skills'); ok(/GAME WORK/.test(o) && !merged.length, 'a game job by one word of its name: never taken for a branch', o);
  setup(['551']); o = await ship('feature/other'); ok(merged.join() === 'feature/other' && !/GAME/.test(o), 'any other branch still ships by its name', o);
  for (const r of ['551, 548, Marches', '551, 548, worker/548-x', '551, marches and shield']) { setup(['548', '551']); o = await ship(r); ok(merged.join() === 'worker/551-x' && (o.match(/#548/g) || []).length === 1, `"${r}": the same game job said twice never stops the rest`, o); }
  for (const r of ['worker/551-salt-and-pepper', 'worker/551-salt-and-pepper, and 551']) { setup(['551']); plus('551', { branch: 'worker/551-salt-and-pepper' }); o = await ship(r); ok(merged.join() === 'worker/551-salt-and-pepper', `a branch with "and" in its name: ${r}`, o); }
  half(['583'], ['551', '583']); plus('583', { title: 'Keyboard words again' }); o = await ship('Keyboard words'); ok(merged.join() === 'worker/551-x', 'the whole name of a finished job never takes an unfinished one along', o);
  half(['583'], ['551', '583']); plus('583', { title: 'Keyboard words again' }); o = await ship('keyboard'); ok(merged.join() === 'worker/551-x' && (o.match(/LEFT OUT[^.]*#583/g) || []).length === 1, 'a word both share: the finished one ships, the other is named', o);
  setup(['551']); o = await ship('548'); ok(/does NOT mean it was never done/.test(o) && !merged.length, 'a job too old for the list is never called never done', o);
  setup(['551']); o = await ship('no such thing'); ok(!/does NOT mean/.test(o), 'only said of a number', o);
  half(['583'], ['551', '583']); plus('583', { title: 'Keyboard words again' }); plus('551', { shipped: 1 }); o = await ship('keyboard'); ok(!merged.length && /LEFT OUT[^.]*#583/.test(o), 'the same word again, once the finished one is out: still never the unfinished one', o);
  half(['583'], ['551', '572', '583']); plus('583', { title: 'Phone and keyboard' }); plus('551', { title: 'Phone fixes' }); plus('572', { title: 'Keyboard colours', pushed: 'pushed `x`', task: 'x' }); o = await ship('phone and keyboard'); ok(merged.join() === 'worker/583-x' && !/LEFT OUT/.test(o), 'a whole name with "and" in it is that one job', o);
  setup(['551', '583']); plus('583', { title: 'Levels 9 and 10, part two' }); o = await ship('Levels 9 and 10, part two'); ok(merged.join() === 'worker/583-x', 'numbers and a comma inside a whole name', o);
  setup(['551', '583']); plus('583', { title: 'Levels 9 and 12' }); o = await ship('12, Levels 9 and 12'); ok(merged.slice().sort().join() === 'worker/551-x,worker/583-x', 'his list number beside such a name: each is its own', o);
  setup(['551', '583']); plus('551', { owner: 'ara' }); o = await W.ship('all, 551', 'ara'); ok(merged.join() === 'worker/551-x', "\"all\" from her beside a number is still only hers", o);
  setup(['551']); job('590', { title: 'More words', branch: 'worker/551-x', status: 'needs_you', partial: true }); o = await ship('551'); ok(merged.join() === 'worker/551-x' && /CARRIES WORK THAT IS NOT FINISHED by its own report: #590 "More words"/.test(o), 'unfinished work on the branch he named is said', o);
  setup(['548', '551']); plus('551', { branch: 'worker/551-in' }); inMain = true; o = await ship('all'); inMain = false; ok(/already in main/.test(o) && /GAME WORK, NOT LOST: #548/.test(o) && !merged.length, '"all" with everything here in already: the game work is still said', o);
  half(['551'], ['551', '563']); plus('551', { title: 'Skills text' }); o = await ship('skills'); ok(!merged.length && /GAME WORK, NOT LOST: #563/.test(o) && /LEFT OUT[^.]*#551/.test(o), 'a word a finished game job shares never ships an unfinished one', o);
  half(['563'], ['563']); job('590', { title: 'Skills system', branch: 'worker/563-x', pushed: 'no commits', task: GAME }); o = await ship('Skills system'); ok(/#590/.test(o) && !/NOT FINISHED|#563/.test(o), 'a game job done over under the same name: the finished one is meant', o);
  half(['582'], ['582']); job('590', { title: 'Both halves', branch: 'worker/582-x', task: GAME }); o = await ship('Both halves'); ok(merged.join() === 'worker/582-x' && !/NOT FINISHED|LEFT OUT/.test(o) && JSON.parse(settings.workers)['590'].shipped && !JSON.parse(settings.workers)['582'].shipped, 'one with both halves the same, and the finished one is what counts as shipped', o);
  half(['551'], ['551']); job('590', { title: 'Keyboard words', branch: 'worker/590-x' }); o = await ship('Keyboard words'); ok(merged.join() === 'worker/590-x' && /LEFT OUT[^.]*#551/.test(o), 'the same name on two branches: the finished one', o);
  setup(['551', '583']); plus('551', { title: 'Keyboard colours' }); plus('583', { title: 'The keyboard and mouse input' }); o = await ship('keyboard and mouse input'); ok(merged.join() === 'worker/583-x', 'part of a name with "and" in it is that one job', o);
  const named3 = (x) => { setup(['551', '583']); plus('551', { title: 'Keyboard colours' }); plus('583', { title: 'Phone fixes' }); job('590', { title: 'Phone and keyboard polish', branch: 'worker/590-x', ...x }); };
  for (const x of [{ status: 'running', pushed: '' }, { shipped: 1 }, { status: 'needs_you', partial: true }]) { named3(x); o = await ship('phone and keyboard'); ok(merged.slice().sort().join() === 'worker/551-x,worker/583-x' && /LEFT OUT/.test(o) === !!x.partial, 'two names that both fit something are two jobs, whatever longer name holds them', o); }
  setup(['551']); job('590', { title: 'More words', branch: 'worker/551-x', status: 'needs_you', partial: true }); o = await ship('worker/551-x'); ok(merged.join() === 'worker/551-x' && /CARRIES WORK THAT IS NOT FINISHED[^.]*#590/.test(o), 'the same by the name of the branch', o);
  setup(['551', '583']); plus('583', { title: 'Levels 9 and 12: boss fights' }); o = await ship('Levels 9 and 12'); ok(merged.join() === 'worker/583-x', 'part of a name with numbers in it never reaches for his list', o);
  setup(['551', '583']); plus('583', { title: 'Levels 9 and 10: boss fights' }); o = await ship('Levels 9 and 10'); ok(merged.join() === 'worker/583-x', 'nor stops the push', o);
  setup(['551', '583']); plus('551', { title: 'Footer links' }); plus('583', { title: 'Hero and footer redesign' }); job('590', { title: 'Shop', branch: 'worker/590-x' }); o = await ship('Hero and footer, 590'); ok(merged.slice().sort().join() === 'worker/583-x,worker/590-x', 'part of a name beside another job', o);
  half(['551'], ['551']); job('590', { title: 'Keyboard words', branch: 'worker/551-x', status: 'running', pushed: '' }); o = await ship('551'); ok(merged.join() === 'worker/551-x' && /NOT FINISHED by its own report: #551/.test(o), 'a retry still running changes nothing: it is said', o);
  half(['551'], ['551']); plus('551', { status: 'stopped' }); o = await ship('551'); ok(merged.join() === 'worker/551-x' && /NOT FINISHED by its own report: #551/.test(o), 'one he stopped, pushed by its number: said', o);
  setup(['582']); job('590', { title: 'More levels', branch: 'worker/582-x', status: 'needs_you', partial: true, task: GAME }); o = await ship('582'); ok(merged.join() === 'worker/582-x' && /NOT FINISHED by its own report: #590/.test(o), 'unfinished game work on the branch: said', o);
  half(['551'], ['551']); plus('540', { id: '540', kind: 'code', title: 'First words', status: 'done', branch: 'worker/551-x', pushed: 'pushed `x`', task: 'x', createdAt: 1 }); job('590', { title: 'Retry', branch: 'worker/551-x', status: 'running', pushed: '' }); o = await ship('all'); ok(!merged.length && /LEFT OUT[^.]*#551/.test(o), '"all" never skips a branch without saying why', o);
  for (const r of ['Levels 9 and 12 and Shop', '590 and Levels 9 and 12', 'Shop and Levels 9 and 12', 'Levels 9 and 12, Shop']) { setup(['551', '583']); plus('583', { title: 'Levels 9 and 12: boss fights' }); job('590', { title: 'Shop', branch: 'worker/590-x' }); o = await ship(r); ok(merged.slice().sort().join() === 'worker/583-x,worker/590-x', `part of a name joined to another job by "and": ${r}`, o); }
  setup(['551']); job('590', { title: 'Shop', branch: 'worker/590-x' }); o = await ship('12 and Shop'); ok(merged.slice().sort().join() === 'worker/551-x,worker/590-x', 'his list number before "and" is still his list number', o);
  half(['551'], ['551']); plus('551', { branch: 'worker/551-in2' }); inMain = true; o = await ship('551'); inMain = false; ok(/already in main/.test(o) && !/NOT FINISHED/.test(o), 'nothing went out, so nothing is said to have', o);
  // any list, any words: unfinished work never goes out unsaid; nothing merged is called left out; game work never merges
  let seed = 7; const rnd = (k) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % k; }, one = (L) => L[rnd(L.length)];
  for (let i = 0; i < 1500; i++) {
    setup([]); const all = {};
    for (let k = 0; k < 2 + rnd(4); k++) { const id = String(600 + k), game = !rnd(3), st = one(['done', 'done', 'part', 'part', 'part stopped', 'failed', 'stopped', 'running']);
      all[id] = { id, kind: 'code', title: `${one(['Skills', 'Keyboard'])} ${one(['words', 'text', 'and maps', '9 and 12'])}`, branch: `worker/b${rnd(4)}${game ? 'g' : ''}`, createdAt: k + 1, task: game ? GAME : 'x', pushed: game ? one(['no commits', '']) : 'pushed `x`', status: st === 'part' ? 'needs_you' : st.replace('part ', ''), partial: /^part/.test(st), ...(rnd(6) ? {} : { shipped: 1 }), ...(rnd(5) ? {} : { purpose: 'rebase' }) }; }
    settings.workers = JSON.stringify(all); const L = Object.values(all), refs = ['all', 'skills', 'keyboard', 'words', 'skills text', 'keyboard and maps', 'Skills 9 and 12', '600', '601', '12'];
    const parts = rnd(3) ? [one(refs)] : [one(refs), one(refs)], ref = parts.join(', '); o = await ship(ref); const left = (/LEFT OUT because[^]*?NOT finished: ([^]*)\. Tell him so; one/.exec(o) || ['', ''])[1], ids = (left.match(/#\d+/g) || []).map((x) => x.slice(1));
    const why = `${ref} ← ${L.map((w) => `${w.id} "${w.title}" ${w.branch} ${w.status}${w.partial ? ' partial' : ''}${w.shipped ? ' shipped' : ''}${w.purpose ? ' rebase' : ''}`).join(' | ')} → ${merged} :: ${o}`;
    assert.ok(!merged.some((b) => /g$/.test(b)), `game work merged: ${why}`);
    assert.strictEqual(new Set(ids).size, ids.length, `named twice: ${why}`); for (const x of ids) assert.ok(all[x].partial && !all[x].shipped && all[x].status !== 'stopped' && !merged.includes(all[x].branch), `wrongly left out: ${why}`);
    for (const b of merged) for (const w of L.filter((x) => x.branch === b && x.partial && !x.purpose && !x.shipped && !L.some((y) => y.branch === b && !y.purpose && (y.status === 'done' || (y.partial && y.status !== 'stopped')) && y.createdAt > x.createdAt))) {
      assert.ok(new RegExp(`CARRIES WORK THAT IS NOT FINISHED[^]*#${w.id}`).test(o), `unfinished work went in unsaid: ${why}`); }
    if (ref === 'all') for (const w of L.filter((x) => x.status === 'done' && !x.purpose && !x.shipped && x.task !== GAME && !merged.includes(x.branch))) assert.ok(L.some((y) => y.branch === w.branch && ids.includes(y.id)), `silently skipped: ${w.id} ${why}`);
    if (ref === 'all') for (const w of L.filter((x) => x.partial && x.status !== 'stopped' && !x.purpose && !x.shipped && !L.some((y) => y.id !== x.id && y.branch === x.branch && (y.status === 'done' || (y.partial && y.status !== 'stopped')) && !y.purpose && y.createdAt > x.createdAt))) assert.ok(ids.includes(w.id), `not named: ${w.id} ${why}`);
  }
  ok(true, '1500 random lists and pushes keep the rule');
  half(['548']); o = await W.statusText(); ok(/#?548[^\n]*NOT finished, NOT ready to push/.test(o) && !/548[^\n]*say "?push/.test(o), 'the job list: unfinished first, then where the game work is', o);
  ok(!G.isGame({ kind: 'code', task: GAME + ' run node jarvis-game.mjs publish 2027 --his-yes "push"' }), 'the job that publishes is not called waiting work');
  ok(!G.isGame(null) && !G.isGame({ kind: 'browse', task: GAME }) && !G.isGame({ kind: 'code' }), 'only code jobs');
  console.log(`${n} passed`);
})().catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
