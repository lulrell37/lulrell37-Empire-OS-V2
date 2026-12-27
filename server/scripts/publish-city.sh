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
gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --title "Empire City (game build)" --notes "The built game the server serves at /city (the Empire OS app opens it). Replaced on each publish." --prerelease
# one piece at a time: packed, measured, uploaded, removed (the workspace has little room to spare)
export TAG TMP
tar -czf - -C "$DIR" . | split -b 700M -d -a 2 --filter='set -e; cat > "$FILE"; n=$(basename "$FILE"); echo "$n $(stat -c %s "$FILE") $(sha256sum "$FILE" | cut -d" " -f1)" >> "$TMP/list"
  ok=; for i in 1 2 3; do if gh release upload "$TAG" "$FILE" --clobber; then ok=1; break; fi; sleep 10; done; rm -f "$FILE"; [ -n "$ok" ]' - "$TMP/city-$V.part"
UNPACKED=$(du -sb "$DIR" | cut -f1)
node -e '
const fs=require("fs"),d=process.argv[1],parts=fs.readFileSync(d+"/list","utf8").trim().split("\n").map(l=>{const [name,size,sha256]=l.split(" ");return {name,size:+size,sha256};});
fs.writeFileSync(d+"/empire-city.json",JSON.stringify({version:process.argv[2],unpacked:+process.argv[3],parts}));' "$TMP" "$V" "$UNPACKED"
gh release upload "$TAG" "$TMP/empire-city.json" --clobber
# KEEP_OLD=1 leaves the pieces of the version before in the release: putting its empire-city.json back brings it back
[ -n "${KEEP_OLD:-}" ] || gh release view "$TAG" --json assets -q '.assets[].name' | grep '^city-' | grep -v "^city-$V" | while read -r old; do gh release delete-asset "$TAG" "$old" -y || true; done
echo "uploaded version $V to release $TAG in $(wc -l < "$TMP/list") pieces"
