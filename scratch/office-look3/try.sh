#!/bin/bash
# bash try.sh <folder> <prefix>  ->  links any new models of that name into the game's folder, puts them in the check build, rebuilds the code
cd "$(dirname "$0")"; for f in $(cd ../../assets/models/$1 && ls $2*.glb); do [ -L assets/models/$1/$f ] || ln -sf "$(realpath ../../assets/models/$1/$f)" assets/models/$1/$f; done
PRE=$2 node add-models.mjs $1 && node js-build.mjs dist/city 2>/dev/null | tail -1
