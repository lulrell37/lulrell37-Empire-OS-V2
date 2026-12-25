#!/bin/bash
# day.sh name "<tweak script>" : the same street by day after a live tweak
./lv.sh "$2;return 1" "n=0&shot=$1&cam=${CAM:--60,2.2,2,-10,7,2}" | cut -c1-160
