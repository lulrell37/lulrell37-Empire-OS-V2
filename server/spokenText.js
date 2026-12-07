// Plain spoken form of written text, shared by worker reports (server/workers.js) and the
// voice-by-default layer (server/voiceAll.js). No AI.
// no URLs, paths, branch names, commit hashes, issue
// numbers, file names, code or markup. Lines become sentences, so every section survives.
function cleanSpoken(text) {
  const lines = String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\bnode\s+[\w.\/-]+\.js\b/g, ' ')
    .replace(/\b(?:worker|server|src|scripts|docs|\.github)\/[\w.\/-]*/gi, ' ')    // known repo paths and branches
    .replace(/\b(?:[\w.-]+\/){2,}[\w.-]+/g, ' ')                                    // any deeper path
    .replace(/\b[\w-]+\.(?:js|json|md|yml|yaml|patch|sh|html|css|kt|ts|tsx)\b/gi, ' ') // file names
    .replace(/\b(?=[0-9a-f]*\d)(?=[0-9a-f]*[a-f])[0-9a-f]{7,40}\b/gi, ' ')           // commit hashes
    .replace(/#\d+/g, ' ')
    .split('\n');
  const out = [];
  for (let l of lines) {
    l = l.replace(/^\s*(?:#{1,6}\s+|[-•*]\s+|\d+[.)]\s+|>\s*)/, '').replace(/[*_>#|]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!/[a-z0-9]/i.test(l)) continue;
    if (/^(?:REPLAY|GAPS)\s*:/i.test(l)) continue;                                      // machine lines, not for the ear
    const head = l.match(/^([A-Z][A-Z0-9 &'\/-]{3,}?)\s*:?$/);                          // "WHAT CAN GO WRONG" heading
    if (head) l = head[1].charAt(0) + head[1].slice(1).toLowerCase();
    out.push(/[.!?:]$/.test(l) ? l.replace(/:$/, '.') : l + '.');
  }
  return out.join(' ').replace(/\s+/g, ' ').replace(/\.\s*\./g, '.').trim();
}

module.exports = { cleanSpoken };
