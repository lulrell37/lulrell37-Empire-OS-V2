// A tiny loader so Node tests can run the app's dependency-light ESM files (src/game/*, src/personas, officeLayout…)
// without a bundler: strips `export`, rewrites relative `import {a,b} from './x'` / `import * as X from` into calls to
// this loader, and evaluates the file with new Function. Handles only the forms those files use.
const fs = require('fs'), path = require('path');
const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (!/\.[a-z]+$/.test(file)) file += '.js';
  if (cache.has(file)) return cache.get(file);
  let src = fs.readFileSync(file, 'utf8');
  const names = [], src2 = [];
  src = src.replace(/^import\s*\*\s*as\s+(\w+)\s+from\s+'([^']+)';?/gm, (_, n, p) => `const ${n}=__req('${p}');`);
  src = src.replace(/^import\s*\{([^}]*)\}\s*from\s*'([^']+)';?/gm, (_, list, p) => `const {${list.replace(/\s+as\s+/g, ':')}}=__req('${p}');`);
  src = src.replace(/^import\s+(\w+)\s+from\s+'([^']+)';?/gm, (_, n, p) => `const ${n}=__req('${p}').default;`);
  src = src.replace(/^export\s+(?:const|let|var)\s+(\w+)/gm, (_, n) => { names.push(n); return `var ${n}`; });
  src = src.replace(/^export\s+(?:async\s+)?function\s+(\w+)/gm, (m, n) => { names.push(n); return m.replace(/^export\s+/, ''); });
  src = src.replace(/^export\s*\{([^}]*)\};?/gm, (_, list) => { list.split(',').map((x) => x.trim()).filter(Boolean).forEach((x) => { const [a, b] = x.split(/\s+as\s+/); names.push(b || a); if (b) src2.push(`var ${b}=${a};`); }); return ''; });
  src = src.replace(/^export\s+default\s+/gm, 'var __default=');
  const out = {};
  const req = (p) => {
    if (!p.startsWith('.')) throw new Error(`lib-esm: cannot load package import '${p}' from ${file}`);
    return load(path.resolve(path.dirname(file), p));
  };
  const body = src + src2.join('') + `\n;${names.map((n) => `__out.${n}=${n};`).join('')}if(typeof __default!=='undefined')__out.default=__default;`;
  cache.set(file, out);
  new Function('__req', '__out', body)(req, out);
  return out;
}
module.exports = { load };
