"""Oldham HMO model: 5 Greaves Street, Oldham OL1 1QN.
Traced from William McCall's proposed plans 06/24/66 sheet 2 of 3, Rev A (6 Feb 2025), 1:50 @ A1.
Coordinates in metres: x from the left (looking at the front), z from the rear (Greaves Street is at +z).
Heights from the elevations (1:100)."""
import json, math

# ---- levels and heights (from the elevations) ----
G, F1, F2 = .25, 3.55, 6.75
EAVES_F, EAVES_R, RIDGE, RIDGE_Z = 6.88, 7.17, 11.3, 6.3
FRONT_Z = 12.3          # front wall outer face
SLOPE_F = (RIDGE - EAVES_F) / (FRONT_Z - RIDGE_Z)
SLOPE_R = (RIDGE - EAVES_R) / (RIDGE_Z - .88)
def roofF(z): return EAVES_F + (FRONT_Z - z) * SLOPE_F
def roofR(z): return EAVES_R + (z - .88) * SLOPE_R

W = 12.0
XL0, XL1, XR0, XR1 = .06, .36, 11.68, 11.94          # side walls
ZB0, ZB1, ZF0, ZF1 = .88, 1.16, 11.85, FRONT_Z       # rear and front walls

R = lambda x0, z0, x1, z1: [round(x0, 3), round(z0, 3), round(x1, 3), round(z1, 3)]
def poly(r): return {"o": [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], "h": []}
def P(pts): return {"o": [[round(a, 3), round(b, 3)] for a, b in pts], "h": []}

# ---- exterior: wall boxes (absolute heights) and glazing ----
walls, glaz, diag = [], [], []
def wall_x(x0, x1, z0, z1, y0, y1, ops, m='stone'):
    """a wall running along x, with openings (a, b, sill, head, kind)"""
    ops = sorted(ops); x = x0
    for a, b, s, h, k in ops:
        if a > x: walls.append({"r": R(x, z0, a, z1), "y0": y0, "y1": y1, "m": m})
        if s > y0: walls.append({"r": R(a, z0, b, z1), "y0": y0, "y1": s, "m": m})
        if h < y1: walls.append({"r": R(a, z0, b, z1), "y0": h, "y1": y1, "m": m})
        glaz.append({"a": a, "b": b, "c": (z0 + z1) / 2, "ax": "x", "y0": s, "y1": h, "k": k})
        x = b
    if x1 > x: walls.append({"r": R(x, z0, x1, z1), "y0": y0, "y1": y1, "m": m})
def wall_z(z0, z1, x0, x1, y0, y1, ops, m='stone'):
    ops = sorted(ops); z = z0
    for a, b, s, h, k in ops:
        if a > z: walls.append({"r": R(x0, z, x1, a), "y0": y0, "y1": y1, "m": m})
        if s > y0: walls.append({"r": R(x0, a, x1, b), "y0": y0, "y1": s, "m": m})
        if h < y1: walls.append({"r": R(x0, a, x1, b), "y0": h, "y1": y1, "m": m})
        glaz.append({"a": a, "b": b, "c": (x0 + x1) / 2, "ax": "z", "y0": s, "y1": h, "k": k})
        z = b
    if z1 > z: walls.append({"r": R(x0, z, x1, z1), "y0": y0, "y1": y1, "m": m})

# front (Greaves Street): two tall windows each floor, the double entrance door, three small windows over it
wall_x(XL0, XR1, ZF0, ZF1, 0, EAVES_F, [
    (.94, 3.91, G + 1.17, G + 3.15, 'win'), (8.12, 11.09, G + 1.17, G + 3.15, 'win'),
    (5.18, 6.85, G, G + 2.6, 'door'),
    (.94, 3.91, F1 + 1.08, F1 + 3.1, 'win'), (8.12, 11.09, F1 + 1.08, F1 + 3.1, 'win')][:3])
# wall_x handles one band of openings at a time: split the front by storey
walls.clear(); glaz.clear()
def band_x(x0, x1, z0, z1, bands, m='stone'):
    for y0, y1, ops in bands: wall_x(x0, x1, z0, z1, y0, y1, ops, m)
def band_z(z0, z1, x0, x1, bands, m='stone'):
    for y0, y1, ops in bands: wall_z(z0, z1, x0, x1, y0, y1, ops, m)

band_x(XL0, XR1, ZF0, ZF1, [
    (0, F1, [(.94, 3.91, G + 1.17, G + 3.15, 'win'), (5.18, 6.85, G, G + 2.6, 'door'), (8.12, 11.09, G + 1.17, G + 3.15, 'win')]),
    (F1, EAVES_F, [(.94, 3.91, F1 + 1.08, F1 + 3.1, 'win'), (4.84, 5.3, F1 + 2.15, F1 + 3.05, 'win'), (5.78, 6.24, F1 + 2.15, F1 + 3.05, 'win'),
                   (6.72, 7.18, F1 + 2.15, F1 + 3.05, 'win'), (8.12, 11.09, F1 + 1.08, F1 + 3.1, 'win')])])
# rear: left part (Bedrooms 1, 5), the stair/ramp part on the right; the canted bay in between
band_x(XL0, 4.55, ZB0, ZB1, [
    (0, F1, [(.92, 3.92, G + 1.17, G + 3.15, 'win')]),
    (F1, EAVES_R, [(.92, 3.92, F1 + 1.1, F1 + 2.95, 'win')])])
band_x(8.0, XR1, ZB0, ZB1, [
    (0, F1, [(9.32, 10.24, G + 1.2, G + 2.7, 'win'), (10.59, 11.56, G, G + 2.2, 'door')]),
    (F1, F2, [(9.32, 11.42, G + 3.25, G + 4.85, 'win')]),
    (F2, 9.35, [(9.32, 11.42, F2 + .7, F2 + 1.85, 'win')])])
# right side (gable): small windows to Bedroom 4's en-suite and the first-floor living room
band_z(ZB0, ZF1, XR0, XR1, [
    (0, F1, [(6.73, 7.65, G + 1.5, G + 2.9, 'win')]),
    (F1, EAVES_F, [(6.73, 7.65, F1 + 1.25, F1 + 2.55, 'win')])])
# left side (on the boundary): blank
walls.append({"r": R(XL0, ZB0, XL1, ZF1), "y0": 0, "y1": F1, "m": "stone"}); walls.append({"r": R(XL0, ZB0, XL1, ZF1), "y0": F1, "y1": EAVES_F, "m": "stone"})
# gable tops (triangles drawn by the viewer)
gables = [{"x0": XL0, "x1": XL1}, {"x0": XR0, "x1": XR1}]
# canted bay at the rear (Bedrooms 3 and 7), two storeys
bay = {"o": [[4.55, .88], [5.18, .26], [7.18, .26], [8.0, .88]], "i": [[4.81, 1.03], [5.3, .56], [7.24, .56], [7.67, .96]], "top": F2 + .1,
       "win": [[5.4, 6.96]], "sill": [G + 1.17, F1 + 1.1], "head": [G + 3.15, F1 + 2.95]}

# ---- interior: per level ----
def gaps(lo, hi, doors):
    out, a = [], lo
    for d0, d1 in sorted(doors):
        if d0 > a: out.append((a, d0))
        a = max(a, d1)
    if hi > a: out.append((a, hi))
    return out
def wx(parts, x0, x1, z0, z1, doors=()):
    for a, b in gaps(x0, x1, doors): parts.append(poly(R(a, z0, b, z1)))
def wz(parts, z0, z1, x0, x1, doors=()):
    for a, b in gaps(z0, z1, doors): parts.append(poly(R(x0, a, x1, b)))

L = {}
# ======== ground floor: Bedrooms 1-4, entrance hall, ramp and stair ========
p = []
wz(p, ZB1, 11.85, 4.56, 4.81, [(4.33, 5.2), (8.45, 9.3)])        # Bedrooms 1/2 | hall
wx(p, XL1, 4.56, 5.38, 5.52, [(.7, 1.41)])                          # Bedroom 1 | en-suites
wz(p, 5.52, 8.18, 2.47, 2.57)                                       # between the two en-suites
wx(p, XL1, 2.47, 8.0, 8.18)
wx(p, 2.57, 4.56, 8.18, 8.27, [(2.87, 3.58)])
wx(p, 4.81, 8.99, 4.0, 4.09, [(4.94, 5.82)])                        # Bedroom 3 | corridor
wz(p, 1.0, 4.0, 7.66, 7.76, [(2.35, 3.15)])                         # Bedroom 3 | its en-suite
wz(p, ZB1, 5.6, 8.99, 9.22, [(4.62, 5.45)])                         # ramp room
wx(p, 7.22, XR0, 5.6, 5.85)
wz(p, 5.85, 9.4, 7.22, 7.47, [(6.58, 7.44)])                        # Bedroom 4 door
wz(p, 9.4, 11.85, 7.22, 7.47)
wx(p, 4.81, 5.18, 9.44, 9.79); wx(p, 6.85, 7.22, 9.44, 9.79)        # inner door piers
wz(p, 5.85, 7.74, 8.68, 8.76)
wx(p, 8.68, XR0, 7.66, 7.74, [(8.9, 9.6)])                          # Bedroom 4 | en-suite
p.append(poly(R(XL1, 2.82, .55, 4.63)))                             # chimney breasts
p.append(poly(R(XL1, 8.27, .55, 10.15)))
L[0] = {"y": G, "ceil": 3.0, "top": F1, "part": p,
        "diag": [[[7.67, .96], [8.99, 2.08]]],
        "units": {
            1: [R(XL1, ZB1, 4.56, 5.38), R(XL1, 5.52, 2.47, 8.0)],
            2: [R(.55, 8.27, 4.56, 11.85), R(XL1, 10.15, .55, 11.85), R(2.57, 5.52, 4.56, 8.18)],
            3: [[[4.81, 4.0], [4.81, 1.03], [5.3, .56], [7.24, .56], [7.66, .95], [7.66, 4.0]], [[7.76, 1.05], [8.99, 2.08], [8.99, 4.0], [7.76, 4.0]]],
            4: [R(7.47, 7.74, XR0, 11.85), R(7.47, 5.85, 8.68, 7.74), R(8.76, 5.85, XR0, 7.66)]},
        "wet": {1: [R(XL1, 5.52, 2.47, 8.0)], 2: [R(2.57, 5.52, 4.56, 8.18)], 3: [R(7.76, 2.08, 8.99, 4.0)], 4: [R(8.76, 5.85, XR0, 7.66)]},
        "common": [R(4.81, 4.09, 7.22, 11.85), R(7.22, 4.09, 8.99, 5.6), R(9.22, ZB1, XR0, 5.6)],
        "commonRooms": [("Entrance hall", 6.0, 10.6), ("Hall", 6.0, 6.5), ("Ramp and stair", 9.9, 3.2)],
        "fix": [  # shower, wc, basin per en-suite (r: wall side 0 -z, 1 +x, 2 +z, 3 -x)
            ("shower", R(1.56, 5.53, 2.46, 6.43), 0), ("basin", R(2.17, 6.8, 2.47, 7.3), 1), ("wc", R(1.85, 7.45, 2.47, 7.95), 1),
            ("shower", R(2.58, 5.53, 3.48, 6.43), 0), ("basin", R(2.57, 6.8, 2.87, 7.3), 3), ("wc", R(3.76, 5.52, 4.24, 6.12), 0),
            ("shower", R(7.77, 3.2, 8.98, 3.99), 2), ("wc", R(8.4, 2.3, 8.99, 2.78), 1), ("basin", R(7.8, 1.25, 8.25, 1.65), 0),
            ("shower", R(10.6, 5.86, 11.67, 6.6), 0), ("basin", R(9.0, 5.86, 9.5, 6.22), 0), ("wc", R(9.78, 5.86, 10.24, 6.46), 0)],
        "furn": [
            (1, "bed2", 1.5, 3.8, 1.9, 1.4, 3), (1, "desk", 1.05, 1.42, 1.1, .5, 0), 
            (2, "bed2", 1.5, 10.5, 1.9, 1.4, 3), (2, "desk", 4.0, 11.6, 1.1, .5, 2), 
            (3, "bed2", 5.75, 2.1, 1.9, 1.35, 3), (3, "desk", 6.25, .8, 1.1, .45, 0), 
            (4, "bed2", 8.45, 9.7, 1.95, 1.45, 3), (4, "desk", 11.43, 11.2, .5, 1.1, 1), (4, "armchair", 7.95, 11.25, .8, .8, 3)],
        "tall": [R(3.96, ZB1, 4.56, 2.68), R(.55, 8.27, 2.55, 8.9), R(6.15, 3.4, 7.6, 3.98), R(9.84, 7.74, XR0, 8.35), R(7.47, 5.85, 8.68, 6.47)],
        "kit": [], "hob": [],
        "rooms": [(1, "Bedroom 1", 2.4, 2.6), (1, "En-suite", 1.2, 6.9), (2, "Bedroom 2", 2.6, 10.0), (2, "En-suite", 3.3, 6.9),
                  (3, "Bedroom 3", 6.1, 2.8), (3, "En-suite", 8.4, 3.0), (4, "Bedroom 4", 9.8, 9.9), (4, "En-suite", 10.2, 6.95)]}

# ======== first floor: Bedrooms 5-7, kitchen, living and dining (with a second kitchen run) ========
p = []
wz(p, ZB1, 11.85, 4.56, 4.81, [(4.33, 5.2), (6.5, 7.38)])
wx(p, XL1, 2.56, 4.55, 4.68)                                        # Bedroom 5 | en-suite
wz(p, 4.68, 6.2, 2.47, 2.56, [(4.72, 5.45)])
wx(p, XL1, 4.56, 6.2, 6.35)                                         # between en-suites
wz(p, 6.35, 8.0, 2.47, 2.56, [(7.2, 7.92)])
wx(p, XL1, 2.56, 8.0, 8.18)
wx(p, 4.81, 8.99, 4.02, 4.09, [(4.94, 5.82)])
wz(p, 1.0, 4.02, 7.66, 7.76, [(2.35, 3.15)])
wz(p, ZB1, 5.6, 8.99, 9.22, [(4.62, 5.45)])
wx(p, 7.22, XR0, 5.6, 5.85)
wx(p, 4.81, 7.22, 7.52, 7.6, [(6.36, 7.1)])                         # kitchen door from the landing
wz(p, 5.6, 8.6, 7.22, 7.47); wz(p, 11.24, 11.85, 7.22, 7.47)        # kitchen opens to the living room
p.append(poly(R(8.68, 5.85, 10.47, 6.25)))                          # chimney breast
p.append(poly(R(XL1, 2.82, .55, 4.55))); p.append(poly(R(XL1, 8.18, .55, 10.15)))
L[1] = {"y": F1, "ceil": 2.9, "top": F2, "part": p,
        "diag": [[[7.67, .96], [8.99, 2.08]]],
        "units": {
            5: [R(XL1, ZB1, 4.56, 4.55), R(2.56, 4.55, 4.56, 6.2), R(XL1, 4.68, 2.47, 6.2)],
            6: [R(.55, 8.18, 4.56, 11.85), R(XL1, 10.15, .55, 11.85), R(2.56, 6.35, 4.56, 8.18), R(XL1, 6.35, 2.47, 8.0)],
            7: [[[4.81, 4.02], [4.81, 1.03], [5.3, .56], [7.24, .56], [7.66, .95], [7.66, 4.02]], [[7.76, 1.05], [8.99, 2.08], [8.99, 4.02], [7.76, 4.02]]]},
        "wet": {5: [R(XL1, 4.68, 2.47, 6.2)], 6: [R(XL1, 6.35, 2.47, 8.0)], 7: [R(7.76, 2.08, 8.99, 4.02)]},
        "common": [R(4.81, 4.09, 8.99, 5.6), R(4.81, 5.6, 7.22, 7.52), R(9.22, ZB1, XR0, 5.6), R(4.81, 7.6, 7.22, 11.85), R(7.47, 5.85, XR0, 11.85), R(7.22, 8.6, 7.47, 11.24)],
        "tileFloor": [R(4.81, 7.6, 7.22, 11.85), R(10.95, 7.6, XR0, 11.85)],
        "commonRooms": [("Kitchen 1", 6.0, 9.6), ("Kitchen 2", 11.0, 9.6), ("Living and dining", 9.4, 8.5), ("Landing", 6.4, 5.0), ("Stair", 10.4, 3.0)],
        "fix": [
            ("wc", R(XL1, 4.72, .95, 5.18), 3), ("shower", R(XL1, 5.3, 1.3, 6.19), 3), ("basin", R(1.65, 5.85, 2.1, 6.2), 2),
            ("shower", R(XL1, 6.36, 1.3, 7.25), 3), ("basin", R(1.65, 6.35, 2.1, 6.7), 0), ("wc", R(XL1, 7.35, .95, 7.8), 3),
            ("shower", R(7.77, 3.22, 8.98, 4.01), 2), ("wc", R(8.4, 2.3, 8.99, 2.78), 1), ("basin", R(7.8, 1.25, 8.25, 1.65), 0)],
        "furn": [
            (5, "bed2", 1.5, 2.85, 1.9, 1.4, 3), (5, "desk", 4.0, 1.42, 1.1, .5, 0), 
            (6, "bed2", 1.5, 10.3, 1.9, 1.4, 3), (6, "desk", 4.32, 8.5, .5, 1.1, 1), 
            (7, "bed2", 5.75, 2.1, 1.9, 1.35, 3), (7, "desk", 6.25, .8, 1.1, .45, 0), 
            (0, "sofa", 8.05, 7.4, .9, 2.1, 3), (0, "coffee", 9.15, 7.4, .6, 1.0, 0), (0, "armchair", 10.38, 7.45, .75, .75, 1), (0, "unit", 9.6, 6.45, 1.6, .4, 0),
            (0, "dining", 9.55, 10.15, 1.0, 2.0, 0), (0, "stool", 8.35, 10.3, .4, .4, 0), (0, "stool", 8.35, 10.9, .4, .4, 0)],
        "tall": [R(2.56, 5.55, 4.56, 6.2), R(.55, 8.18, 2.58, 8.8), R(6.15, 3.4, 7.6, 3.99)],
        "kit": [  # Kitchen 1 (drawn), Kitchen 2 (marked up along the right-hand wall of the living room)
            {"b": R(4.81, 8.0, 5.42, 11.85), "side": "w"}, {"b": R(5.42, 11.25, 7.0, 11.85), "side": "s"},
            {"b": R(7.3, 10.0, 8.1, 11.2), "side": "i"},
            {"b": R(11.06, 7.9, XR0, 11.6), "side": "e"}],
        "hob": [R(4.88, 9.15, 5.41, 10.06), R(11.1, 9.4, 11.66, 10.0)],
        "sinks": [[6.1, 11.55], [11.37, 8.6]],
        "rooms": [(5, "Bedroom 5", 2.4, 1.9), (5, "En-suite", 1.4, 5.5), (6, "Bedroom 6", 2.6, 9.4), (6, "En-suite", 1.4, 7.1),
                  (7, "Bedroom 7", 6.1, 2.8), (7, "En-suite", 8.4, 3.0)]}

# ======== second floor (in the roof): Bedrooms 8-10, kitchen-diner, bathroom ========
p = []
wx(p, XL1, 4.56, 2.25, 2.35); wx(p, 4.81, 8.99, 2.25, 2.35)          # rear knee walls (1.5 m line)
wx(p, XL1, 4.56, 10.68, 10.78); wx(p, 4.81, 7.22, 10.68, 10.78); wx(p, 7.47, XR0, 10.68, 10.78)   # front knee walls
wz(p, ZB1, 10.68, 4.56, 4.81, [(4.3, 5.22)])                         # Bedroom 8 | bathroom; opening to the corridor
wz(p, 4.2, 6.76, 3.56, 3.65, [(5.82, 6.55)])                         # Bedroom 8 door
wx(p, 3.56, 4.56, 4.2, 4.27)
wx(p, XL1, 2.62, 5.7, 5.8, [(1.32, 2.12)])                           # Bedroom 8 | en-suite (sliding door)
wz(p, 5.8, 8.15, 2.62, 2.76)
wx(p, XL1, 2.62, 6.85, 6.97)
wx(p, 2.76, 4.56, 6.68, 6.76, [(3.75, 4.5)])                         # Bedroom 9 door
wx(p, XL1, 2.62, 8.05, 8.15, [(1.32, 2.12)])
wx(p, 4.81, 8.78, 4.12, 4.2, [(7.95, 8.75)])                         # bathroom door
wz(p, 2.35, 4.2, 8.78, 8.99)
wz(p, ZB1, 5.6, 8.99, 9.22, [(4.62, 5.45)])
wx(p, 4.81, 7.22, 5.27, 5.33, [(4.9, 5.62)])                         # kitchen door
wz(p, 5.6, 10.68, 7.22, 7.47)
wx(p, 7.22, XR0, 5.6, 5.85, [(7.75, 8.53)])                          # Bedroom 10 door
wz(p, 5.85, 7.93, 10.38, 10.47, [(7.1, 7.85)])
wx(p, 10.38, XR0, 7.93, 8.03)
L[2] = {"y": F2, "ceil": 2.4, "top": 9.15, "part": p, "diag": [],
        "units": {
            8: [R(XL1, 2.35, 4.56, 4.2), R(XL1, 4.2, 3.56, 5.7), R(2.76, 5.7, 3.56, 6.68), R(XL1, 5.8, 2.62, 6.85)],
            9: [R(XL1, 8.15, 4.56, 10.68), R(2.76, 6.76, 4.56, 8.15), R(XL1, 6.97, 2.62, 8.05)],
            10: [R(7.47, 5.85, XR0, 10.68)]},
        "wet": {8: [R(XL1, 5.8, 2.62, 6.85)], 9: [R(XL1, 6.97, 2.62, 8.05)], 10: [R(10.47, 5.85, XR0, 7.93)]},
        "common": [R(4.81, 2.35, 8.78, 4.12), R(4.81, 4.2, 8.99, 5.27), R(3.65, 4.27, 4.56, 6.68), R(9.22, ZB1, XR0, 5.6), R(4.81, 5.33, 7.22, 10.68), R(4.81, 5.27, 7.22, 5.33)],
        "tileFloor": [R(4.81, 2.35, 8.78, 4.12), R(4.81, 5.33, 7.22, 10.68)],
        "commonRooms": [("Kitchen 3", 6.0, 8.6), ("Bathroom", 6.8, 3.2), ("Landing", 6.6, 4.7), ("Stair", 10.4, 3.0)],
        "fix": [
            ("shower", R(XL1, 5.81, 1.1, 6.84), 3), ("basin", R(1.15, 6.5, 1.6, 6.84), 2), ("wc", R(1.75, 5.81, 2.2, 6.4), 0),
            ("shower", R(XL1, 6.98, 1.1, 8.04), 3), ("basin", R(1.15, 6.98, 1.6, 7.3), 0), ("wc", R(1.75, 7.45, 2.2, 8.04), 2),
            ("shower", R(10.48, 5.86, 11.67, 6.66), 0), ("wc", R(11.1, 6.75, 11.67, 7.22), 1), ("basin", R(11.32, 7.35, 11.67, 7.82), 1),
            ("bath", R(4.85, 3.12, 5.7, 4.11), 3), ("wc", R(6.05, 3.55, 6.5, 4.11), 2), ("basin", R(6.85, 3.76, 7.3, 4.11), 2)],
        "furn": [
            (8, "bed2", 1.5, 4.6, 1.9, 1.35, 3), (8, "desk", .78, 3.0, .45, 1.1, 3), 
            (9, "bed2", 1.5, 9.25, 1.9, 1.35, 3), (9, "desk", 3.75, 10.35, 1.1, .45, 2), 
            (10, "bed2", 10.7, 9.1, 1.95, 1.4, 1), (10, "desk", 7.72, 7.9, .45, 1.1, 3), (10, "armchair", 7.95, 10.0, .8, .8, 3),
            (0, "dining", 6.05, 6.55, .95, 1.25, 0)],
        "tall": [R(3.95, 3.15, 4.56, 4.2), R(2.78, 6.8, 3.38, 8.15), R(8.68, 6.25, 10.38, 6.85)],
        "kit": [{"b": R(4.85, 10.08, 7.22, 10.68), "side": "s"}, {"b": R(6.62, 7.9, 7.22, 10.08), "side": "e"}],
        "hob": [R(6.64, 9.0, 7.18, 9.6)],
        "sinks": [[5.95, 10.38]],
        "rooms": [(8, "Bedroom 8", 2.0, 3.3), (8, "En-suite", 1.5, 6.3), (9, "Bedroom 9", 2.6, 9.4), (9, "En-suite", 1.5, 7.5),
                  (10, "Bedroom 10", 9.2, 8.9), (10, "En-suite", 11.0, 6.9)],
        # dormer windows in the roof (sill, head from the elevations)
        "dormers": [
            {"f": "f", "x0": 1.93, "x1": 3.35, "z": 10.68}, {"f": "f", "x0": 5.27, "x1": 6.73, "z": 10.68}, {"f": "f", "x0": 8.86, "x1": 10.3, "z": 10.68},
            {"f": "r", "x0": 1.9, "x1": 3.35, "z": 2.3}, {"f": "r", "x0": 4.6, "x1": 7.68, "z": 2.3, "gable": True}]}

# floor areas from the drawing (bedroom / combined with en-suite)
AREAS = {1: (17.3, 23.2), 2: (14.5, 20.0), 3: (9.6, 12.8), 4: (19.4, 24.3), 5: (17.1, 20.8), 6: (18.6, 22.6), 7: (10.0, 13.4), 8: (11.3, 14.2), 9: (10.9, 13.9), 10: (14.9, 17.8)}
LEVEL_OF = {1: 0, 2: 0, 3: 0, 4: 0, 5: 1, 6: 1, 7: 1, 8: 2, 9: 2, 10: 2}
ASPECT = {1: 'Rear', 2: 'Greaves Street', 3: 'Rear bay', 4: 'Greaves Street and side', 5: 'Rear', 6: 'Greaves Street', 7: 'Rear bay', 8: 'Rear dormer', 9: 'Front dormer', 10: 'Front dormer'}
FLOOR = {0: 'Ground', 1: 'First', 2: 'Second'}

out = {"name": "Greaves Street", "address": "5 Greaves Street, Oldham OL1 1QN", "W": W, "D": FRONT_Z,
       "lv": {"G": G, "F1": F1, "F2": F2, "EAVES_F": EAVES_F, "EAVES_R": EAVES_R, "RIDGE": RIDGE, "RIDGE_Z": RIDGE_Z, "FRONT_Z": FRONT_Z},
       "walls": walls, "glaz": glaz, "gables": gables, "bay": bay,
       "stair": [9.22, ZB1, XR0, 5.6], "north": 200, "levels": {}, "rooms": []}
for k, lv in L.items():
    o = {"y": lv["y"], "ceil": lv["ceil"], "top": lv["top"], "part": lv["part"], "diag": lv["diag"]}
    o["unitFloor"] = {str(n): [P(s) if isinstance(s[0], list) else poly(s) for s in polys] for n, polys in lv["units"].items()}
    o["wet"] = {str(n): v for n, v in lv["wet"].items()}
    o["common"] = [poly(r) for r in lv["common"]]
    o["tileFloor"] = lv.get("tileFloor", [])
    o["commonRooms"] = [{"name": a, "x": x, "z": z} for a, x, z in lv["commonRooms"]]
    o["fix"] = [{"t": t, "b": b, "r": r} for t, b, r in lv["fix"]]
    o["furn"] = [{"flat": n, "t": t, "x": x, "z": z, "w": w, "d": d, "r": r} for n, t, x, z, w, d, r in lv["furn"]]
    o["tall"] = lv["tall"]; o["kit"] = lv["kit"]; o["hob"] = lv["hob"]; o["sinks"] = lv.get("sinks", [])
    o["rooms"] = [{"flat": n, "name": a, "x": x, "z": z} for n, a, x, z in lv["rooms"]]
    o["units"] = sorted(lv["units"])
    if "dormers" in lv: o["dormers"] = lv["dormers"]
    out["levels"][str(k)] = o
out["flats"] = [{"n": n, "label": str(n), "level": LEVEL_OF[n], "floor": FLOOR[LEVEL_OF[n]], "area": AREAS[n][0], "combined": AREAS[n][1], "aspect": ASPECT[n]} for n in range(1, 11)]
json.dump(out, open('build/model.json', 'w'))
open('build/model.js', 'w').write('window.OH_MODEL=' + json.dumps(out, separators=(',', ':')) + ';\n')
print('walls', len(walls), 'glaz', len(glaz), 'units', sum(len(l["units"]) for l in L.values()))
