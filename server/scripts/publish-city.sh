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
  for d in vehicles homes fronts neon marine street bikes bridge interior; do
    ls assets/models/$d/*.glb >/dev/null 2>&1 || { echo "assets/models/$d has no models here: publish from the owner's workspace (.wt/game), not from this copy" >&2; exit 1; }
  done
  (cd "$GAME" && { [ -d node_modules ] || npm install --no-audit --no-fund; } \
    && node fetch-office-assets.mjs && node fetch-city-assets.mjs \
    && { [ -d assets/city/impostor ] || node bake-trees.mjs; } \
    && node build.mjs)
fi
DIR="$GAME/dist/city"
[ -f "$DIR/index.html" ] || { echo "no build at $DIR (run node build.mjs in $GAME)" >&2; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
tar -czf "$TMP/empire-city.tar.gz" -C "$DIR" .
gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --title "Empire City (game build)" --notes "The built game the server serves at /city (the Empire OS app opens it). Replaced on each publish." --prerelease
gh release upload "$TAG" "$TMP/empire-city.tar.gz" --clobber
echo "uploaded $(du -h "$TMP/empire-city.tar.gz" | cut -f1) to release $TAG"
