// Done over twice and still not an A+: he hears why, and exactly what is left (owner, 2026-12-30: "if it has to go through redos twice, then it
// should come back to me telling me why it has to continue to be redone and give me the scope"). Once per piece of work; the redoing goes on
// meanwhile, and the unfinished work itself is never in it. Used by araGrade.js, workers.js, execTeam.js and execProjects.js.
const AFTER = 2;
const line = (x) => String(x || '').replace(/\s+/g, ' ').trim();
const dot = (x) => (/[.!?]$/.test(x) ? x : `${x}.`);
function text({ who, what, why, left = [], before = [], redos = AFTER }) {
  const l = left.map(line).filter(Boolean), done = before.map(line).filter((x) => x && !l.includes(x));
  return `🔁 ${line(who)} has done this over ${redos === 2 ? 'twice' : `${redos} times`} and it still isn't an A+, so it's being done again.\n\n**The work:** ${line(what).slice(0, 220)}\n**Why:** ${dot(line(why) || 'it still misses part of what you asked for')}\n**What's left to fix:**\n${l.map((x) => `- ${dot(x)}`).join('\n') || '- Being worked out.'}${done.length ? `\n**Sent back for earlier:**\n${done.slice(-6).map((x) => `- ${dot(x)}`).join('\n')}` : ''}\n\nThey're still on it. You don't have to do anything; tell me if you want it changed or stopped.`;
}
const due = (redos) => redos === AFTER;
module.exports = { AFTER, due, text };
