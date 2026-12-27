#!/bin/bash
# ./fit-all.sh <dir> : fit-draw.mjs split over the cores (env as for it)
for p in 0 1 2;do PART=$p/3 node fit-draw.mjs "$1" & done;wait
