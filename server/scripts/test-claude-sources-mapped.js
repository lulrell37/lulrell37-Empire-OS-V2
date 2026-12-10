// Every server file that calls claudeText / chatAs / webResearch has a label in FILE_SOURCES (worker #333), so no call shows as unlabeled.
const fs = require('fs'), path = require('path');
const { FILE_SOURCES, fromStack } = require('../claudeSource');
const root = path.join(__dirname, '..');
const skip = new Set(['llm.js', 'claudeSub.js', 'claudeSource.js']);
let bad = [];
const walk = (d) => { for (const f of fs.readdirSync(d, { withFileTypes: true })) {
  if (f.name === 'node_modules' || f.name === 'scripts') continue;
  const p = path.join(d, f.name);
  if (f.isDirectory()) walk(p);
  else if (f.name.endsWith('.js') && !skip.has(f.name) && /\b(claudeText|chatAs|webResearch)\(/.test(fs.readFileSync(p, 'utf8')) && !FILE_SOURCES[f.name]) bad.push(f.name);
} };
walk(root);
if (bad.length) { console.error('unlabeled callers:', bad.join(', ')); process.exit(1); }
const r = fromStack('Error\n at x (/srv/server/personaVoice.js:1:1)');
if (r.label !== 'ara voice script') { console.error('personaVoice not labeled'); process.exit(1); }
console.log('ok - every claude caller file is labeled');
