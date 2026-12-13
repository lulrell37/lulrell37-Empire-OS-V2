#!/usr/bin/env bash
# Upload the built Empire City game to the GitHub release the server serves /city from
# (server/routes/city.js). Run from the repo root after building the preview:
#   (cd scratch/office-look3 && node build.mjs)   # writes dist/empire-look3.html
#   server/scripts/publish-city.sh [path/to/built.html]
# The server notices the new upload within 10 minutes; no redeploy needed.
set -euo pipefail
SRC=${1:-scratch/office-look3/dist/empire-look3.html}
TAG=empire-city
[ -f "$SRC" ] || { echo "no build at $SRC" >&2; exit 1; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
cp "$SRC" "$TMP/empire-city.html"
gh release view "$TAG" >/dev/null 2>&1 || gh release create "$TAG" --title "Empire City (game build)" --notes "The built game the server serves at /city. Replaced on each publish." --prerelease
gh release upload "$TAG" "$TMP/empire-city.html" --clobber
echo "uploaded $(du -h "$SRC" | cut -f1) to release $TAG"
