// "Push" for the game (owner, 2027-01-01: "I need what is done pushed… make the push happen"). The game's code is kept in his PRIVATE project, so a finished
// game job has no branch in this public one, and [WORKER_SHIP] answered "no finished job with an unmerged branch". That was passed on to him as "it was never
// pushed", and nine finished pieces were ordered again from scratch. Now the ship says what those jobs are, which update is waiting and how it goes live.
// Reads only; publishing stays a job with his own yes (scratch/office-look3/JARVIS.md). node server/scripts/test-game-ship.js
const own = require('./ownRepo');
// a code job that worked in the private game project: its task sends it there, and it pushed nothing here
const worksOnGame = (w) => !!w && w.kind === 'code' && /game-code\.sh/.test(String(w.task || '')) && !/jarvis-game\.mjs (publish|back)\b/.test(String(w.task || '')); // a job that only publishes is no piece of work of its own
const isGame = (w) => worksOnGame(w) && !/^pushed/.test(String(w.pushed || ''));
// the update that waits beside the live game, or null; throws when it can't be read
async function waiting(f = fetch) {
  const r = await f(`${own.API}/releases/tags/empire-city`, { headers: own.headers(), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
  const A = (await r.json()).assets || [], read = async (n) => {
    const a = A.find((x) => x.name === n); if (!a) return null;
    const t = own.asset(a), q = await f(t.url, { headers: t.headers, signal: AbortSignal.timeout(10000) });
    if (!q.ok) throw new Error(`${n}: ${q.status}`);
    return q.json();
  };
  const live = await read('empire-city.json'), next = await read('empire-city-next.json');
  return live && next && next.from === live.version ? { version: String(next.version), words: String(next.words || '') } : { none: true, live: live ? String(live.version || '') : '', words: live ? String(live.words || '') : '' };
}
// what J.A.R.V.I.S. is told about game jobs somebody tried to ship. jobs: [] = nothing to say
async function note(jobs, f = fetch, both = []) {
  if (!jobs.length && !both.length) return '';
  const say = (L) => L.map((w) => `#${w.id} "${w.title}"`).join(', '), names = say(jobs), half = [...jobs, ...both].filter((w) => w.partial);
  const head = ['GAME WORK, NOT LOST:',
    jobs.length ? `${names} ${jobs.length === 1 ? 'is a game job. Its' : 'are game jobs. Their'} code is saved in the private game project (empire-city-models), so that work never has a branch here.` : '',
    both.length ? `${say(both)} worked on the game too: that half is saved in the private game project; only the half in this project is what was handled above.` : '',
    half.length ? `NOT FINISHED by ${half.length === 1 ? 'its' : 'their'} own report: ${say(half)}. Tell him that first, and never call ${half.length === 1 ? 'it' : 'them'} ready.` : '',
    'Never tell Mr. Burrus game work was not pushed, and never have it built again from the start.'].filter(Boolean).join(' ');
  let u;
  try { u = await waiting(f); } catch (e) { return `${head} Which game update is waiting could not be read just now (${e.message}); say so, and look again in a minute.`; }
  if (!u || u.none) return `${head} No game update is waiting to go live right now: it is either live already or not put together yet. Live now: ${u && u.words ? u.words.slice(0, 600) : 'could not be read'}. Check the jobs' reports before saying which.`;
  return `${head} The game goes live by publishing, not by this tag. Waiting for his yes: version ${u.version}: ${u.words.slice(0, 900)} (A piece that is not named there may be live already, or not joined in yet: look at its report, never guess.) IF he has already seen that version's list of changes and is telling you to push it, start the publish job now, in this reply: [WORKER_START: code | Publish the game | Mr. Burrus said, in his exact words: "…". Run bash scripts/game-code.sh, then in scratch/office-look3 run node jarvis-game.mjs publish ${u.version} --his-yes "his exact words", and report only once his server serves it.] IF he has not seen the list, give it to him now in plain words (changed because he asked / changed that he did not ask for / not sure) and ask for his yes once. Check in that version's report that the piece he means is really in it.`;
}
module.exports = { isGame, worksOnGame, waiting, note };
