#!/bin/bash
# One person from spec to finished stage: CHAR=atlas ara_hq/make.sh [first stage 1-6] [views] [WxH] [samples]
# 1 body, 2 pose, 3 clothes, 4 hair, 5 glasses, 6 makeup; then small pictures of the dressed result.
cd "$(dirname "$0")/.."; F=${1:-1}; VIEWS=${2:-face,front}; RES=${3:-560x700}; N=${4:-40}
run() { timeout 280 ./blender.sh -b --python "ara_hq/$1" -- "${@:2}" 2>&1 | grep -E "Error|error:|, line [0-9]|^NO |opening|GLASSES|s\]|EYEZ|TEETH|BROWS|NAILS|HAIR|PIECE|RENDERED|KILLED"; }
G=$(python3 -c "import json;print(1 if json.load(open('people/$CHAR.json')).get('glasses') else '')")
S=$(python3 -c "import json;print(1 if json.load(open('people/$CHAR.json')).get('platforms') else '')")   # patent platform pumps have their own script
[ $F -le 1 ] && run body.py; [ $F -le 2 ] && { timeout 100 ./blender.sh -b --python ara_hq/pose.py 2>&1 | grep -E "Error|, line|KILLED"; }
[ $F -le 3 ] && { run wear.py s2_posed s3_wear; [ -n "$S" ] && run shoes.py s3_wear s3_wear; }; [ $F -le 4 ] && run hair_locks.py s3_wear s4_hair      # clothes first: hair lies on top of them
if [ -n "$G" ]; then [ $F -le 5 ] && run glasses.py s4_hair s8_glasses; [ $F -le 6 ] && run makeup.py s8_glasses s9_makeup; else [ $F -le 6 ] && run makeup.py s4_hair s9_makeup; fi
[ "$VIEWS" != none ] && run studio.py s9_makeup s9 $N $VIEWS $RES; true
