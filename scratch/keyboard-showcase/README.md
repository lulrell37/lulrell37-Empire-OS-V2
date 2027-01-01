# Keyboard showcase

The Instagram video of the Arrow Keyboard (36 s, 1080x1920, 24 fps). The app on the phone is the real one, filmed touch by touch on an
emulator. Some arrow-key and pen frames join two real captures, and the handwriting was traced by a script. The phone, the keycaps, the light,
the music and the key sounds are made here. The finished video is in Mr. Burrus's Drive,
never in the repo.

1. `capture.py` taps through the real app and saves one lossless picture per touch (`$WORK/takes`).
2. `timeline.py` says which picture is on the phone at each video frame, and when each key is hit.
3. `scene.py` + `shots.py` film the 3D shots in Blender (Cycles, no graphics card needed); `render.sh` does them all and can be stopped and started.
4. `sound.py` makes the music and the key sounds, hit for hit with the picture; `hear.py` measures them.
5. `grade.py film $WORK/frames out.mp4 $WORK/sound.wav` lays the real screen in at full sharpness, adds the titles and grade, and cuts it.

`WORK` (default `/tmp/work`) also needs `fonts/` with Archivo from Google Fonts (OFL), `fire.png` (the Noto fire emoji, 512 px) and Blender 4.5 at
`bl/b/blender` (or `BLENDER=`). Python: numpy, scipy, pillow, opencv-python-headless, OpenEXR, Hershey-Fonts, pyloudnorm.
`stills.sh 55 12 hook:20 pen:40` shows single frames. Titles are `LABEL` / `titles` in `grade.py`; lengths are `CUT` (`grade.py`, `sound.py`) and the last
camera key of each shot.
