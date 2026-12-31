"""Moving traffic drawn instanced: a hatchback-style car, a town bus, a scooter with rider and a street dog, each
one object per level with its wheels built in. Original designs, no brands. Nose +Y. Painted parts are near
white so the game can colour each vehicle."""
import math

from mathutils import Vector

import lib

BODY, WHITE, DARK, BLACK, STEEL = 0xEDEDED, 0xF2EFE6, 0x1A1C20, 0x101114, 0xAEB3B9
SKIN, SHIRT, TROUSER, HELMET = 0x9C6B4A, 0x3B5C8A, 0x2C3038, 0xD8B21F
FUR, FUR_DARK = 0xB98E5A, 0x6E4F2E


def wheel(b, x, y, radius, width, level):
    seg = (14, 10, 6)[level]
    w = width / 2
    b.lathe((x, y, radius), [(-w, radius * 0.6), (-w, radius * 0.9), (-w * 0.6, radius), (w * 0.6, radius),
                             (w, radius * 0.9), (w, radius * 0.6)], "Matte", BLACK, "x", seg, closed=True)
    if level < 2:
        b.cylinder((x, y, radius), radius * 0.6, width * 0.9, "Chrome", STEEL, "x", seg)


def section(y, half, low, high, points):
    r = min(0.14, half * 0.4, (high - low) * 0.35)
    ring = []
    for cx, cz, start in ((half - r, high - r, 0), (-(half - r), high - r, 1), (-(half - r), low + r, 2),
                          (half - r, low + r, 3)):
        for i in range(points + 1):
            a = (start + i / points) * math.pi / 2
            ring.append(Vector((cx + math.cos(a) * r, y, cz + math.sin(a) * r)))
    return ring


def lamps(b, half, front, rear, z):
    for x in (-1, 1):
        b.box((x * half, front, z), (0.26, 0.03, 0.13), "LampFront", 0xFFFFFF)
        b.box((x * half, rear, z), (0.22, 0.03, 0.14), "LampRear", 0xA30F12)


def car(b, level):
    points = (3, 2, 1)[level]
    low = [(-1.83, 0.7, 0.42, 0.9), (-1.6, 0.8, 0.3, 1.0), (0.9, 0.8, 0.3, 0.98), (1.65, 0.77, 0.32, 0.82),
           (1.85, 0.68, 0.42, 0.7)]
    b.loft([section(*s, points) for s in low], "Paint", BODY)
    top = [(-1.7, 0.66, 0.95, 1.05), (-1.45, 0.7, 0.95, 1.5), (0.1, 0.7, 0.95, 1.54), (0.8, 0.68, 0.95, 1.05)]
    b.loft([section(*s, points) for s in top], "Paint", BODY)
    # Glass sits just proud of the cabin.
    b.panel([[Vector((x, 0.79, 1.08)) for x in (-0.6, 0.6)], [Vector((x, 0.2, 1.52)) for x in (-0.6, 0.6)]],
            "Glass", (0, 1, 1))
    b.panel([[Vector((x, -1.69, 1.1)) for x in (-0.56, 0.56)], [Vector((x, -1.5, 1.45)) for x in (-0.56, 0.56)]],
            "Glass", (0, -1, 0.5))
    for x in (-1, 1):
        b.box((x * 0.705, -0.55, 1.25), (0.012, 1.5, 0.32), "Glass")
    lamps(b, 0.5, 1.855, -1.835, 0.66)
    if level < 2:
        b.box((0, -1.845, 0.55), (0.42, 0.02, 0.11), "Matte", WHITE)
        b.box((0, 1.86, 0.48), (1.2, 0.06, 0.14), "Matte", DARK)
    for x in (-0.72, 0.72):
        for y in (-1.2, 1.2):
            wheel(b, x, y, 0.3, 0.2, level)


def bus(b, level):
    points = (3, 2, 1)[level]
    body = [(-4.2, 1.12, 0.45, 2.85), (-4.0, 1.15, 0.4, 2.95), (3.9, 1.15, 0.4, 2.95), (4.2, 1.08, 0.5, 2.7)]
    b.loft([section(*s, points) for s in body], "Paint", BODY)
    for x in (-1, 1):
        b.box((x * 1.156, -0.15, 2.05), (0.012, 7.1, 0.72), "Glass")
        b.box((x * 1.158, 0, 1.3), (0.012, 8.0, 0.16), "Matte", WHITE)
        if level == 0:
            for i in range(9):
                b.box((x * 1.165, -3.7 + i * 0.89, 2.05), (0.015, 0.07, 0.76), "Matte", DARK)
    b.box((0, 4.21, 1.95), (1.96, 0.02, 0.95), "Glass")
    b.box((0, 4.215, 2.62), (1.5, 0.02, 0.24), "Matte", DARK)
    b.box((0, -4.21, 2.1), (1.7, 0.02, 0.6), "Glass")
    b.box((0, 0, 0.42), (2.24, 8.3, 0.16), "Matte", DARK)
    lamps(b, 0.78, 4.22, -4.22, 0.85)
    if level < 2:
        b.box((-1.16, 3.15, 1.35), (0.012, 0.75, 1.75), "Matte", DARK)  # door, on the kerb side (-X is left)
        b.box((0, -4.22, 1.35), (1.3, 0.02, 0.28), "Matte", WHITE)
    for x in (-0.98, 0.98):
        for y in (-2.7, 2.8):
            wheel(b, x, y, 0.46, 0.3, level)


def scooter(b, level):
    seg = (10, 6, 4)[level]
    for y in (-0.6, 0.62):
        wheel(b, 0, y, 0.23, 0.12, level)
    b.box((0, -0.44, 0.52), (0.4, 0.78, 0.34), "Paint", BODY, bevel=0.07 if level == 0 else 0.0)
    b.box((0, -0.42, 0.72), (0.28, 0.7, 0.1), "Matte", DARK)
    b.box((0, 0.42, 0.62), (0.36, 0.14, 0.66), "Paint", BODY, turn=(0.32, 0, 0))
    b.box((0, 0.08, 0.33), (0.32, 0.5, 0.08), "Matte", BLACK)
    b.box((0, 0.54, 1.04), (0.14, 0.03, 0.09), "LampFront", 0xFFFFFF)
    b.box((0, -0.86, 0.6), (0.16, 0.05, 0.1), "LampRear", 0xA30F12)
    if level < 2:
        b.tube([(-0.3, 0.38, 1.05), (0.3, 0.38, 1.05)], 0.022, "Matte", BLACK, 4)
        b.tube([(0, 0.62, 0.23), (0, 0.45, 1.02)], 0.035, "Chrome", STEEL, 5)
    # The rider: seated, helmeted, hands on the bar.
    b.lathe((0, -0.3, 0), [(0.78, 0.001), (0.8, 0.15), (1.0, 0.15), (1.28, 0.18), (1.36, 0.06)], "Matte", SHIRT,
            "z", seg)
    b.lathe((0, -0.26, 0), [(1.36, 0.001), (1.4, 0.09), (1.5, 0.13), (1.6, 0.1), (1.64, 0.001)], "Matte", HELMET,
            "z", seg)
    for x in (-0.14, 0.14):
        b.tube([(x, -0.32, 0.82), (x, 0.08, 0.78), (x, 0.14, 0.38)], 0.065, "Matte", TROUSER, seg)
        b.tube([(x * 1.4, -0.27, 1.24), (x * 1.6, 0.02, 1.07), (x * 1.8, 0.36, 1.06)], 0.038, "Matte", SKIN, seg)


def dog(b, level):
    seg = (8, 5)[level]
    b.tube([(0, -0.24, 0.42), (0, 0, 0.43), (0, 0.22, 0.45)], 0.11, "Matte", FUR, seg)
    b.lathe((0, 0.34, 0), [(0.48, 0.001), (0.5, 0.08), (0.58, 0.085), (0.65, 0.001)], "Matte", FUR, "z", seg)
    b.box((0, 0.44, 0.53), (0.07, 0.11, 0.06), "Matte", FUR_DARK)
    for x in (-0.05, 0.05):
        b.box((x, 0.32, 0.66), (0.03, 0.04, 0.09), "Matte", FUR_DARK)
    for x in (-0.07, 0.07):
        for y in (-0.22, 0.2):
            b.tube([(x, y, 0.4), (x, y, 0.01)], 0.028, "Matte", FUR_DARK if y < 0 else FUR, seg)
    b.tube([(0, -0.26, 0.46), (0, -0.4, 0.62)], 0.022, "Matte", FUR_DARK, 4)


def build(_spec):
    made = []
    for column, (name, draw, levels) in enumerate((("VEH_Car", car, 3), ("VEH_Bus", bus, 3),
                                                   ("VEH_ScooterRide", scooter, 3), ("ENV_Dog", dog, 2))):
        for level in range(levels):
            builder = lib.Builder(lean=level > 0)
            draw(builder, level)
            obj = builder.object(f"{name}_A_LOD{level}", smooth=42)
            lib.bake([obj], [obj], dirt=0.3, strength=0.55, rays=12)
            made.append((obj, column, level))
    for obj, column, level in made:  # spread out for the viewer; the game places each by its own origin
        obj.location = (column * 5.0, -level * 11.0, 0)
