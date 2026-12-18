#!/bin/bash
# Blender with the MPFB body library loaded (the plain .tools/blender.sh uses a settings folder without it).
T=/home/runner/workspace/.tools
export LD_LIBRARY_PATH="$T/syslibs/usr/lib/x86_64-linux-gnu${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
export LIBGL_DRIVERS_PATH="$T/syslibs/usr/lib/x86_64-linux-gnu/dri"
export BLENDER_USER_RESOURCES="${BLENDER_USER_RESOURCES:-/home/runner/workspace/.config/blender/4.2}"
# Always under the memory guard: a build that runs away is stopped, the session is not (2026-12-18, A.R.A.'s render did that).
[ -n "$GUARDED" ] && exec "$T/blender/blender" "$@"
exec python3 "$(dirname "$(readlink -f "$0")")/guard.py" --floor "${GUARD_FLOOR:-1300}" --log "$T/char-work/guard.log" -- "$T/blender/blender" "$@"
