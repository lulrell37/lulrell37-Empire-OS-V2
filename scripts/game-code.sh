#!/usr/bin/env bash
# Gets the code of the game (Empire City) for a code job. It is kept in a private project, so game work never starts from this public checkout.
#   bash scripts/game-code.sh [folder]     default ../empire-game
# This job's own branch there if it has one already (a continued run), otherwise a new one from game/live = exactly what is live.
set -euo pipefail
CODE=lulrell37/empire-city-models
DIR=${1:-../empire-game}
JOB=${BRANCH:-job/$(date -u +%Y%m%d%H%M%S)}
KEY=${GAME_CODE_TOKEN:-${WORKER_PUSH_TOKEN:-${GH_TOKEN:-}}}
[ -n "$KEY" ] || { echo "STOPPED: no token here can open the private game project (WORKER_PUSH_TOKEN is not set)."; exit 1; }
[ ! -e "$DIR" ] || { echo "STOPPED: $DIR is already there; carry on in it."; exit 1; }
PRIV=$(GH_TOKEN="$KEY" gh api "repos/$CODE" -q .private 2>/dev/null) || { echo "STOPPED: the token has no access to the private game project. Mr. Burrus has to give WORKER_PUSH_TOKEN access to it."; exit 1; }
[ "$PRIV" = true ] || { echo "STOPPED: the game project is not private any more. Tell Mr. Burrus before anything is saved there."; exit 1; }
export GAME_CODE_TOKEN="$KEY"
# the token stays in the environment: it is never written into the clone or printed
H='!f() { echo username=x-access-token; echo "password=${GAME_CODE_TOKEN:-${WORKER_PUSH_TOKEN:-$GH_TOKEN}}"; }; f'
git -c credential.helper= -c credential.helper="$H" clone -q --filter=blob:none --no-checkout "https://github.com/$CODE.git" "$DIR"
cd "$DIR"
git config credential.https://github.com.helper ""
git config --add credential.https://github.com.helper "$H"
git config user.name "J.A.R.V.I.S. worker"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
if git rev-parse -q --verify "origin/$JOB" >/dev/null; then git checkout -q -B "$JOB" "origin/$JOB"; echo "Carrying on with this job's saved work."
else git checkout -q -B "$JOB" --no-track origin/game/live; echo "New branch from the live game's code."; fi
git push -q -u origin "$JOB"
echo "READY: $(pwd)/scratch/office-look3 (branch $JOB, private). Read JARVIS.md there first."
