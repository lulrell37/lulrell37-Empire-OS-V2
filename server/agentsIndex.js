// A short index of AGENTS.md (the build notes) for J.A.R.V.I.S.'s engine turns.
// Claude Code auto-loads CLAUDE.md from its working directory, and ours is `@AGENTS.md`: all ~300 KB
// (~75-85k tokens) went into EVERY front-desk engine turn, and every cold prompt cache re-wrote it
// (about $1.50 a turn on Opus, 2026-12-09 usage report). Front-desk turns now run with
// CLAUDE_CODE_DISABLE_CLAUDE_MDS=1 and carry this index instead: each `## ` section with its line
// number, so the engine reads just the part it needs (Read AGENTS.md with offset/limit) and
// [SEARCH_CODE] / [READ_CODE] cover the code. Nothing in AGENTS.md changes; its rules are only indexed.
// node server/scripts/test-lean-engine.js
const fs = require('fs');
const path = require('path');

let cache = null;
function build(text) {
  const lines = String(text || '').split('\n');
  const out = [];
  let fence = false;
  lines.forEach((l, i) => {
    if (/^```/.test(l)) fence = !fence;
    if (fence || !/^## /.test(l)) return;
    out.push(`L${i + 1} ${l.replace(/^##\s+/, '').replace(/`/g, '').replace(/\s+/g, ' ').trim().slice(0, 90)}`);
  });
  return { lines: lines.length, sections: out };
}
function index(dir) {
  try {
    const file = path.join(dir, 'AGENTS.md');
    const st = fs.statSync(file);
    if (cache && cache.file === file && cache.mtime === st.mtimeMs && cache.size === st.size) return cache.text;
    const { lines, sections } = build(fs.readFileSync(file, 'utf8'));
    const text = `[BUILD NOTES INDEX — AGENTS.md (${lines} lines, ~${Math.round(st.size / 1024)} KB) is NOT preloaded into this turn, to keep every turn light. It holds the full build notes and Mr. Burrus's standing rules for every subsystem. When a question touches how something is built or decided, Read ${file} with offset/limit at the line below (60-150 lines is usually enough) or Grep it for the exact words; [SEARCH_CODE] / [READ_CODE] read live main. Sections (line, heading):\n${sections.join('\n')}]`;
    cache = { file, mtime: st.mtimeMs, size: st.size, text };
    return text;
  } catch { return ''; }
}
module.exports = { index, build };
