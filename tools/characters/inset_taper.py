# Pure maths for fix_rig.py's "skin under clothes" inset (no Blender needed, so it can be unit-tested with plain python3).
# The body is sunk INSET metres under every garment so bent knees / hips / elbows never poke skin through. Done flat, the full
# 8 mm stopped dead at a garment's open edge (waistband, cuff, collar, hem): the triangle that crosses the hem then dived 8 mm into
# it and showed as a notch cut into the skin right at the edge (worker #475, Resident 2's shorts). Now the inset fades to 0
# (smoothstep) as a covered vertex gets close to the garment's open edge, over a margin that is never shorter than twice the
# body's own edge length there, because the coarse torso mesh (edges up to ~2.5 cm) can't show a fade shorter than one edge.
INSET = 0.008        # full sink under a garment, metres
MARGIN = 0.018       # fade length near an open edge, metres (15-20 mm asked for)
MARGIN_EDGES = 2.0   # ...but at least this many of the body's own edges at that vertex
MARGIN_MAX = 0.05    # ...and never more than 5 cm, so a garment's middle always gets the full inset

def smoothstep(e0, e1, x):
    if e1 <= e0: return 1.0 if x >= e1 else 0.0
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3.0 - 2.0 * t)

def margin_for(edge_len):
    """Fade length for a vertex whose longest body edge is edge_len (metres)."""
    if not edge_len or edge_len != edge_len or edge_len < 0: edge_len = 0.0   # None / NaN / negative -> plain margin
    return min(MARGIN_MAX, max(MARGIN, MARGIN_EDGES * edge_len))

def inset_amount(covered, dist_to_edge, edge_len=0.0):
    """How far (metres) to sink one body vertex. covered: its outward ray hit a garment. dist_to_edge: metres to the nearest
    open edge of any garment (None = the garments have no open edge at all)."""
    if not covered: return 0.0
    if dist_to_edge is None: return INSET
    return INSET * smoothstep(0.0, margin_for(edge_len), max(0.0, dist_to_edge))
