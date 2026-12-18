#!/usr/bin/env node
// Claude Code PostToolUse hook for a worker job (worker.yml): when J.A.R.V.I.S. has sent this job a message (picked up by
// scripts/worker-inbox-poll.js into $WORKER_INBOX_FILE), put it in front of the model right now as extra context, then
// clear it so it's given once. Nothing new = no output. Never fails the tool call.
const fs = require('fs');
const file = process.env.WORKER_INBOX_FILE || '/tmp/worker-inbox.txt';
try {
  const taken = `${file}.${process.pid}`;
  fs.renameSync(file, taken); // atomic: the poller starts a fresh file
  const text = fs.readFileSync(taken, 'utf8').trim();
  fs.rmSync(taken, { force: true });
  if (text) {
    const ctx = `NEW MESSAGE FROM J.A.R.V.I.S. (Mr. Burrus's words passed on to you, just now, while you work). Act on it now: it overrides the original task where they differ. If it changes what you're doing, adjust your plan (.worker-plan.md) and carry on.\n\n${text}`.slice(0, 9000);
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: ctx } }));
  }
} catch { /* no message waiting */ }
process.exit(0);
