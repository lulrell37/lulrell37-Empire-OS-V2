#!/bin/bash
# look.sh <script.py> view view ... : pictures of the saved sculpt, two at a time so the machine keeps breathing
B=/home/runner/workspace/.tools/blender.sh; S=$1; shift; export THREADS=2
while [ $# -gt 0 ]; do for v in $1 $2; do timeout 110 $B -b -t 2 --python "$S" -- again $v 2>&1 | grep "Error\|line [0-9]" & done; wait; shift; shift 2>/dev/null; done
