#!/usr/bin/env bash
# Installs server/node_modules COMPLETELY or fails loudly with the reason (worker.yml runs this
# before Claude starts). 2026-11-29: server/package-lock.json's "resolved" URLs point at Replit's
# internal package-firewall.replit.local/.internal, which a GitHub runner can't resolve
# (EAI_AGAIN), so `npm ci` crashed ("Exit handler never called") and left pg, ws and ffmpeg-static
# as empty folders: workers #122/#123 couldn't run their tests. The lock is rewritten to the public
# registry in a TEMP copy (integrity hashes are unchanged), installed there and moved in, so no
# tracked file is touched.
set -u
cd "$(dirname "$0")/../server" || exit 1
NEED="pg ws express ffmpeg-static"
# Loading ffmpeg-static isn't enough: --ignore-scripts skips the download of the program itself (2026-12-22: "ok" with no ffmpeg, clip tests failed).
check() { node -e "for (const m of process.argv.slice(1)) require(m); if (!require('fs').existsSync(require('ffmpeg-static'))) throw new Error('the ffmpeg program is missing')" $NEED 2>/tmp/deps-check.log; }
ffmpeg_get() { [ -f node_modules/ffmpeg-static/install.js ] && { for _ in 1 2 3; do node node_modules/ffmpeg-static/install.js >>/tmp/npm.log 2>&1 && return 0; sleep 3; done; }; return 0; }
if check; then echo "server deps ok (already complete)"; exit 0; fi
ffmpeg_get # a complete install that only misses the program needs nothing else
if check; then echo "server deps ok (ffmpeg fetched)"; exit 0; fi
T=$(mktemp -d)
cp package.json "$T/"
sed -E 's#https?://package-firewall\.replit\.(local|internal)/npm/#https://registry.npmjs.org/#g' package-lock.json > "$T/package-lock.json"
rm -rf node_modules
if ! (cd "$T" && npm ci --ignore-scripts --no-audit --no-fund >/tmp/npm.log 2>&1) && ! (cd "$T" && rm -rf node_modules && npm install --ignore-scripts --no-audit --no-fund >>/tmp/npm.log 2>&1); then
  echo "SERVER NPM INSTALL FAILED — tests cannot run. Reason:"; tail -25 /tmp/npm.log; exit 1
fi
mv "$T/node_modules" node_modules
ffmpeg_get
if check; then echo "server deps ok ($NEED)"; exit 0; fi
echo "SERVER NPM INSTALL INCOMPLETE — a module still fails to load: $(head -c 400 /tmp/deps-check.log)"; tail -15 /tmp/npm.log; exit 1
