// Measures what one front-desk engine turn carries before and after the lighter turns (2026-12-09). Run: node server/scripts/measure-engine-prompt.js
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://x@localhost/x';
const fs = require('fs'); const path = require('path');
const eng = require('../jarvisEngine');
const root = path.resolve(__dirname, '..', '..');
const agents = fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8');
const claudeMd = fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');
const persona = 'PERSONA PROMPT PLACEHOLDER '.repeat(1);
const base = eng.engineBrief(persona, { readOnly: false, dir: root, checkout: 'abc1234, its newest commit is 3 min old', index: '' });
const index = eng.agentsIndex(root);
const lean = eng.engineBrief(persona, { readOnly: false, dir: root, checkout: 'abc1234, its newest commit is 3 min old', index });
const tok = (n) => Math.round(n / 3.8); // AGENTS.md is dense prose + code: ~3.8 chars per token
const before = base.length + agents.length + claudeMd.length; // brief + CLAUDE.md auto-load (@AGENTS.md)
const after = lean.length;
console.log(JSON.stringify({ briefChars: base.length, agentsMdChars: agents.length, indexChars: index.length, beforeChars: before, afterChars: after, beforeTokens: tok(before), afterTokens: tok(after), savedTokens: tok(before - after), pctSaved: Math.round((1 - after / before) * 100) }, null, 1));
