# Pure maths for fix_rig.py's "skin under clothes" inset (no Blender needed, so it can be unit-tested with plain python3).
# The body is sunk INSET metres under every garment so bent knees / hips / elbows never poke skin through. Done flat, the full
# 8 mm stopped dead at a garment's open edge (waistband, cuff, collar, hem): the triangle that crosses the hem then dived 8 mm into
# it and showed as a notch cut into the skin right at the edge (worker #475, Resident 2's shorts). Now the inset fades to 0
# where the skin is visible: a covered spot right beside bare skin sinks only so far that the skin, where it actually goes under
# the cloth, is at most DIP_MAX deep (the body mesh is coarse, edges up to ~6 cm, so this is worked out per edge from where the
# cover really ends); deeper under the cloth the full inset stays, fading only near a garment's open edge.
INSET = 0.008        # full sink under a garment, metres
MARGIN = 0.018       # fade length near a garment's open edge (a loose cuff you can look into), metres (15-20 mm asked for)
DIP_MAX = 0.0025     # the most the skin may dip where it goes under a garment (the notch you can see), metres

def smoothstep(e0, e1, x):
    if e1 <= e0: return 1.0 if x >= e1 else 0.0
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)

def border_cap(t):
    """Sink allowed on a covered spot right beside bare skin, when the garment's cover ends at fraction t of the way from it to
    that bare spot. The skin between is straight, so its depth where it goes under the cloth is amount * (1 - t): kept under
    DIP_MAX. Cover ending near the bare spot (t close to 1) -> up to the full inset, so skin just inside a hem stays covered."""
    if t is None or t != t: t = 0.5
    t = min(1.0, max(0.0, t))
    return INSET if t >= 1.0 - DIP_MAX / INSET else DIP_MAX / (1.0 - t)

def inset_amount(covered, dist_to_edge):
    """How far (metres) to sink a covered body spot that is NOT right beside bare skin (those get border_cap). dist_to_edge:
    metres, along the skin, to the nearest open edge of any garment (None = no open edge at all)."""
    if not covered: return 0.0
    if dist_to_edge is None or dist_to_edge != dist_to_edge: return INSET
    return INSET * smoothstep(0.0, MARGIN, max(0.0, dist_to_edge))
