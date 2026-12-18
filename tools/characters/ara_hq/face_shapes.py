# The moving face: what each game morph is made of, in MPFB's expression units (full settings, not added to the resting face).
# rest = the face the game body is built with (a soft closed mouth); a person's own resting look can be set as "rest" in their spec.
_own = dict(SPEC.get("expression", {})); _eyes = {k: v for k, v in _own.items() if k.startswith("eye")}   # her own lids and brows stay
REST = {**_eyes, **SPEC.get("rest", {"mouth-corner-puller": .28})}
def _f(**k): return {**_eyes, **{a.replace("_", "-"): v for a, v in k.items()}}
SHAPES = {
    "smile": _own or _f(mouth_corner_puller=.6, mouth_parling=.6),
    "open": _f(mouth_open=.62, mouth_corner_puller=.1),                                           # ah
    "wide": _f(mouth_open=.14, mouth_retraction=.45, mouth_parling=.8, mouth_corner_puller=.25),  # ee, s
    "round": _f(mouth_open=.22, mouth_pursing=.6, mouth_protusion=.35),                           # oo, w
    "press": _f(mouth_compression=.6, mouth_corner_puller=.1),                                    # m, b, p
    "blink": {**REST, "eye-left-closure": 1.0, "eye-right-closure": 1.0, "eye-left-slit": 0, "eye-right-slit": 0},
    "brows": {**REST, "eyebrows-left-up": .7, "eyebrows-right-up": .7, "eyebrows-left-inner-up": .3, "eyebrows-right-inner-up": .3},
}
SHAPES.update(SPEC.get("shapes", {}))
