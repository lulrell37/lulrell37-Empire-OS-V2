#!/usr/bin/env bash
# Build Empire City (the game, and the app's home since 2026-12-13) and upload it to the GitHub release the server serves /city
# from (server/routes/city.js). Run from the repo root:
#   server/scripts/publish-city.sh            # fetches any free model pack file not yet on disk (both fetchers skip what is
#                                             # there, so models added since the last publish come too), builds dist/city, uploads it
#   server/scripts/publish-city.sh --no-build # uploads the dist/city already built
# The server notices the new upload within 10 minutes; no redeploy needed.
set -euo pipefail
GAME=scratch/office-look3
TAG=empire-city
if [ "${1:-}" != "--no-build" ]; then
  # The game's own models (cars, houses, storefronts, the new bodies) are too big for git and live only on the machine that built
  # them (owner's workspace, .wt/game/assets/models). Building without them would publish a broken, older-looking game.
  for d in vehicles homes fronts neon marine street bikes bridge interior arms; do
    ls assets/models/$d/*.glb >/dev/null 2>&1 || { echo "assets/models/$d has no models here: publish from the owner's workspace (.wt/game), not from this copy" >&2; exit 1; }
  done
  (cd "$GAME" && { [ -d node_modules ] || npm install --no-audit --no-fund; } \
    && node fetch-office-assets.mjs && node fetch-city-assets.mjs \
    && { [ -d assets/city/impostor ] || node bake-trees.mjs; } \
    && node build.mjs)
fi
DIR="$GAME/dist/city"
[ -f "$DIR/index.html" ] || { echo "no build at $DIR (run node build.mjs in $GAME)" >&2; exit 1; }
# GitHub takes at most 2 GB a file: the packed game goes up in pieces, then empire-city.json (the list the server reads) last, so the
# server never sees half a publish. The pieces of the publish before are removed after that.
TMP=$(mktemp -d "${PUBLISH_TMP:-$GAME/dist}/publish.XXXXXX"); trap 'rm -rf "$TMP"' EXIT
V=$(date -u +%Y%m%d%H%M%S)
tar -czf - -C "$DIR" . | split -b 700M -d -a 2 - "$TMP/city-$V.part"
UNPACKED=$(du -sb "$DIR" | cut -f1)
node -e '
const fs=require("fs"),c=require("crypto"),d=process.argv[1];
(async()=>{const parts=[];for(const n of fs.readdirSync(d).filter(x=>x.startsWith("city-")).sort()){const h=c.createHash("sha256");for await(const b of fs.createReadStream(d+"/"+n))h.update(b);parts.push({name:n,size:fs.statSync(d+"/"+n).size,sha256:h.digest("hex")});}
fs.writeFileSync(d+"/empire-city.json",JSON.stringify({version:process.argv[2],unpacked:+process.argv[3],parts}));})();' "$TMP" "$V" "$UNPACKED"
gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --title "Empire City (game build)" --notes "The built game the server serves at /city (the Empire OS app opens it). Replaced on each publish." --prerelease
for f in "$TMP"/city-"$V".part*; do gh release upload "$TAG" "$f" --clobber || { sleep 10; gh release upload "$TAG" "$f" --clobber; }; done
gh release upload "$TAG" "$TMP/empire-city.json" --clobber
gh release view "$TAG" --json assets -q '.assets[].name' | grep '^city-' | grep -v "^city-$V" | while read -r old; do gh release delete-asset "$TAG" "$old" -y || true; done
echo "uploaded $(du -ch "$TMP"/city-* | tail -1 | cut -f1) to release $TAG in $(ls "$TMP"/city-* | wc -l) pieces"
