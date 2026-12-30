"""Street props drawn many times: coconut palm, banyan and a parked scooter, three levels each.
Original designs, no brands. Scooter nose +Y; its body is near-white so the game can colour each one."""
import math
import random

import bmesh
from mathutils import Vector, noise

import lib

BARK, LEAF, LEAF_DARK, NUT = 0x7A6650, 0x3F7A2E, 0x2F5E27, 0x6E5B22
BODY, BLACK, SILVER, SEAT = 0xEDEDED, 0x121316, 0xC9CDD2, 0x1D1712


def leaf_panel(b, rows, tint):
    """A leaf seen from both sides."""
    b.panel(rows, "Matte", (0, 0, 1), tint)
    b.panel([[p - Vector((0, 0, 0.01)) for p in row] for row in rows], "Matte", (0, 0, -1), tint)


def palm(b, level):
    rng = random.Random(3)
    path = [Vector((0.55 * (t / 6) ** 2, 0, t)) for t in range(7)]
    path = path if level == 0 else path[::2] if level == 1 else [path[0], path[-1]]
    b.tube(path, 0.15, "Matte", BARK, (8, 5, 3)[level])
    top = Vector((0.55, 0, 6.0))
    fronds = (11, 7, 5)[level]
    steps = (6, 3, 2)[level]
    for i in range(fronds):
        a = i / fronds * math.tau + rng.uniform(-0.2, 0.2)
        out, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        reach, rise = rng.uniform(2.2, 2.9), rng.uniform(0.5, 1.2)
        rows = []
        for k in range(steps + 1):
            t = k / steps
            p = top + out * (reach * t) + Vector((0, 0, rise * math.sin(t * math.pi * 0.8) - 1.1 * t * t))
            half = 0.42 * math.sin(math.pi * (0.08 + 0.9 * t))
            droop = Vector((0, 0, -half * 0.45))
            rows.append([p - side * half + droop, p, p + side * half + droop])
        leaf_panel(b, rows, LEAF if i % 2 else LEAF_DARK)
    if level == 0:
        for i in range(5):
            a = i / 5 * math.tau
            b.lathe(top + Vector((math.cos(a) * 0.2, math.sin(a) * 0.2, -0.28)),
                    [(-0.14, 0.001), (-0.09, 0.1), (0.04, 0.12), (0.12, 0.05), (0.14, 0.001)], "Matte", NUT, "z", 8)


def blob(b, centre, radius, subdivisions, tint, seed):
    """A lumpy clump of leaves."""
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=1)
    bm.verts.index_update()
    points = []
    for v in bm.verts:
        lump = 1 + 0.35 * noise.noise(v.co * 2.1 + Vector((seed, 0, 0)))
        points.append(Vector(centre) + Vector((v.co.x, v.co.y, v.co.z * 0.6)) * radius * lump)
    faces = [[v.index for v in f.verts] for f in bm.faces]
    bm.free()
    b.solid(points, faces, "Matte", tint)


def banyan(b, level):
    b.lathe((0, 0, 0), [(0, 0.55), (0.4, 0.34), (2.2, 0.28), (3.3, 0.36), (3.35, 0.001)], "Matte", BARK, "z",
            (12, 8, 5)[level])
    if level < 2:
        for a, r in ((0.4, 1.5), (2.3, 1.7), (4.4, 1.4)):
            end = Vector((math.cos(a) * r, math.sin(a) * r, 4.3))
            b.tube([(0, 0, 2.8), end * 0.6 + Vector((0, 0, 1.6)), end], 0.11, "Matte", BARK, 5)
        for i in range((12, 5)[level]):  # hanging roots
            a = i * 2.4
            r = 0.5 + (i % 3) * 0.35
            b.tube([(math.cos(a) * r, math.sin(a) * r, 4.0), (math.cos(a) * r, math.sin(a) * r, 1.6 - (i % 2))],
                   0.018, "Matte", 0x8B745A, 3)
    clumps = [(0, 0, 5.2, 2.3), (1.8, 0.5, 4.6, 1.5), (-1.7, 0.9, 4.7, 1.6), (-0.4, -1.8, 4.5, 1.5),
              (0.5, 1.6, 4.9, 1.4), (-0.2, 0.2, 6.3, 1.4)]
    for i, (x, y, z, r) in enumerate(clumps if level < 2 else clumps[:3]):
        blob(b, (x, y, z), r * 0.82, (2, 2, 1)[level], LEAF if i % 2 else LEAF_DARK, i * 7.3)
    # Loose leaves break up the outline of the clumps.
    rng = random.Random(11)
    for i in range((150, 40, 0)[level]):
        x, y, z, r = clumps[i % len(clumps)]
        away = Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.6, 0.8))).normalized()
        p = Vector((x, y, z)) + Vector((away.x, away.y, away.z * 0.65)) * r * rng.uniform(0.85, 1.15)
        u = away.orthogonal().normalized() * (0.34 if level == 0 else 0.6)
        v = away.cross(u).normalized() * (0.18 if level == 0 else 0.34)
        leaf_panel(b, [[p - u, p - v], [p + v, p + u]], LEAF if i % 3 else LEAF_DARK)


def scooter(b, level):
    segments = (16, 10, 6)[level]
    for y in (0.62, -0.58):
        tyre = [(-0.05, 0.13), (-0.065, 0.19), (-0.04, 0.225), (0.04, 0.225), (0.065, 0.19), (0.05, 0.13)]
        b.lathe((0, y, 0.225), tyre, "Matte", BLACK, "x", segments, closed=True)
        if level < 2:
            b.cylinder((0, y, 0.225), 0.13, 0.07, "Matte", SILVER, "x", segments)
    bevel = 0.07 if level == 0 else 0.0
    b.box((0, -0.44, 0.52), (0.42, 0.78, 0.36), "Paint", BODY, turn=(0.06, 0, 0), bevel=bevel)  # side body
    b.box((0, -0.45, 0.74), (0.3, 0.72, 0.12), "Matte", SEAT, bevel=0.05 if level == 0 else 0.0)
    b.box((0, 0.42, 0.62), (0.36, 0.14, 0.66), "Paint", BODY, turn=(0.32, 0, 0), bevel=bevel)  # front apron
    b.box((0, 0.08, 0.33), (0.34, 0.5, 0.09), "Matte", BLACK)  # floor board
    if level < 2:
        b.tube([(0, 0.62, 0.23), (0, 0.5, 0.8), (0, 0.42, 1.03)], 0.04, "Chrome", SILVER, 6)
        b.tube([(-0.34, 0.38, 1.05), (-0.1, 0.43, 1.06), (0.1, 0.43, 1.06), (0.34, 0.38, 1.05)], 0.022, "Matte", BLACK, 5)
        b.box((0, 0.46, 1.04), (0.22, 0.14, 0.14), "Paint", BODY, bevel=bevel * 0.6)
        b.box((0, 0.54, 1.04), (0.12, 0.02, 0.08), "Chrome", 0xF5F1DC)
        b.box((0, 0.66, 0.47), (0.2, 0.34, 0.07), "Paint", BODY, bevel=0.03 if level == 0 else 0.0)  # mudguard
        b.box((0, -0.86, 0.6), (0.16, 0.05, 0.1), "LampRear", 0xA30F12)
        b.tube([(-0.14, -0.72, 0.76), (-0.14, -0.9, 0.82), (0.14, -0.9, 0.82), (0.14, -0.72, 0.76)], 0.016, "Chrome",
               SILVER, 5)


def build(_spec):
    made = []
    for column, (name, draw) in enumerate((("CoconutPalm", palm), ("Banyan", banyan), ("Scooter", scooter))):
        for level in range(3):
            builder = lib.Builder(lean=level > 0)
            draw(builder, level)
            obj = builder.object(f"ENV_{name}_A_LOD{level}", smooth=50)
            lib.bake([obj], [obj], ground=False, strength=0.55, reach=0.5, rays=12, grime=0.25)
            made.append((obj, column, level))
    for obj, column, level in made:  # spread out for the viewer; the game places each by its own origin
        obj.location = (column * 7.0, -level * 7.0, 0)
