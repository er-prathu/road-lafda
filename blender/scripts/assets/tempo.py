"""Small goods carrier: a blue cab, an open bed with sacks and crates. Original design, no branding. Nose +Y."""
import math

from mathutils import Vector

import lib

NAME = "VEH_Tempo"
RADIUS, FRONT_Y, REAR_Y, HALF_TRACK = 0.26, 1.15, -0.95, 0.66
BLUE, WHITE, DARK, STEEL, SACK, CRATE = 0x1F5FA8, 0xE9E6DC, 0x141517, 0xBFC3C9, 0xB9975B, 0x8A5A2E


def section(y, half, low, high, points):
    """A rounded rectangle across the vehicle."""
    r = min(0.11, half * 0.4, (high - low) * 0.35)
    ring = []
    for cx, cz, start in ((half - r, high - r, 0), (-(half - r), high - r, 1), (-(half - r), low + r, 2),
                          (half - r, low + r, 3)):
        for i in range(points + 1):
            a = (start + i / points) * math.pi / 2
            ring.append(Vector((cx + math.cos(a) * r, y, cz + math.sin(a) * r)))
    return ring


def cab(b, points):
    b.loft([section(*s, points) for s in ((0.55, 0.74, 0.42, 1.86), (1.25, 0.74, 0.42, 1.84), (1.45, 0.73, 0.42, 1.5),
                                          (1.66, 0.71, 0.44, 1.12), (1.72, 0.68, 0.5, 0.98))], "PaintedMetal", BLUE)
    # Windscreen and side windows.
    b.panel([[Vector((x, 1.62, 1.22)) for x in (-0.63, 0.63)], [Vector((x, 1.33, 1.73)) for x in (-0.63, 0.63)]],
            "Glass", (0, 1, 0.5))
    for x in (-1, 1):
        b.box((x * 0.745, 0.95, 1.45), (0.012, 0.6, 0.46), "Glass")
        b.box((x * 0.48, 1.725, 0.82), (0.2, 0.03, 0.13), "LampFront", 0xFFFFFF)
    b.box((0, 1.72, 0.6), (1.36, 0.07, 0.14), "Matte", DARK)


def bed(b, detail):
    b.box((0, -0.55, 0.62), (1.54, 2.14, 0.08), "PaintedMetal", 0x2A2C30)
    for x in (-1, 1):
        b.box((x * 0.77, -0.55, 0.9), (0.05, 2.14, 0.5), "PaintedMetal", WHITE, cuts=2 if detail else 0)
        if detail:
            for i in range(5):
                b.box((x * 0.8, -1.5 + i * 0.47, 0.9), (0.02, 0.05, 0.5), "PaintedMetal", BLUE)
    b.box((0, -1.63, 0.9), (1.54, 0.05, 0.5), "PaintedMetal", WHITE)
    b.box((0, 0.5, 0.95), (1.54, 0.05, 0.62), "PaintedMetal", WHITE)


def load(b, detail):
    for x, y, z, turn in ((-0.34, -0.1, 0.85, 0.2), (0.36, -0.2, 0.85, -0.25), (-0.02, -0.55, 1.12, 0.5)):
        b.box((x, y, z), (0.66, 0.5, 0.34), "Matte", SACK, turn=(0, 0, turn), bevel=0.14 if detail else 0)
    for x, z in ((-0.36, 0.89), (0.36, 0.89), (0.3, 1.33)):
        b.box((x, -1.22, z), (0.6, 0.56, 0.44), "Matte", CRATE, cuts=1 if detail else 0)
        if detail:
            for dz in (-0.12, 0.08):
                b.box((x, -1.505, z + dz), (0.62, 0.02, 0.05), "Matte", 0x5C3A1C)


def rear(b):
    b.quad([(-0.46, -1.662, 0.82), (0.46, -1.662, 0.82), (0.46, -1.662, 1.05), (-0.46, -1.662, 1.05)], "Signs",
           (0, -1, 0), row=15)
    b.quad([(-0.19, -1.664, 0.66), (0.19, -1.664, 0.66), (0.19, -1.664, 0.76), (-0.19, -1.664, 0.76)], "Plate",
           (0, -1, 0), row=0, rows=4)
    for x in (-1, 1):
        b.box((x * 0.62, -1.665, 0.6), (0.14, 0.03, 0.1), "LampRear", 0xA30F12)


def wheel(name, x, y):
    b = lib.Builder()
    tyre = [(-0.06, 0.16), (-0.085, 0.19), (-0.085, 0.23), (-0.06, 0.255), (0, 0.26), (0.06, 0.255), (0.085, 0.23),
            (0.085, 0.19), (0.06, 0.16)]
    b.lathe((x, y, RADIUS), tyre, "Matte", 0x141517, "x", 16, closed=True)
    for side in (-1, 1):
        profile = [(side * o, r) for o, r in ((0.05, 0.165), (0.07, 0.15), (0.045, 0.09), (0.08, 0.05), (0.085, 0.001))]
        b.lathe((x, y, RADIUS), profile, "Chrome", 0xAEB3B9, "x", 12)
    return b.object(name, (x, y, RADIUS))


def build(_spec):
    main = lib.Builder()
    cab(main, 4)
    bed(main, True)
    load(main, True)
    rear(main)
    for x in (-1, 1):
        main.tube([(x * 0.74, 1.5, 1.35), (x * 0.9, 1.56, 1.38)], 0.012, "PaintedMetal", DARK, 6)
        main.box((x * 0.92, 1.56, 1.38), (0.06, 0.04, 0.2), "Matte", DARK, bevel=0.015)
        main.box((x * 0.7, FRONT_Y, 0.56), (0.14, 0.66, 0.06), "Matte", DARK)
        main.box((x * 0.7, REAR_Y, 0.56), (0.16, 0.66, 0.06), "Matte", DARK)
    main.box((0, 0.1, 0.45), (0.9, 2.6, 0.14), "Matte", DARK)
    lod0 = main.object(f"{NAME}_LOD0", smooth=40)

    mid = lib.Builder()
    cab(mid, 2)
    bed(mid, False)
    load(mid, False)
    rear(mid)
    lod1 = mid.object(f"{NAME}_LOD1", smooth=40)

    far = lib.Builder()
    cab(far, 1)
    far.box((0, -0.55, 0.9), (1.56, 2.18, 0.55), "PaintedMetal", WHITE)
    far.box((0, -0.8, 1.28), (1.1, 1.3, 0.3), "Matte", SACK)
    lod2 = far.object(f"{NAME}_LOD2")

    wheels = [wheel(f"{NAME}_Wheel{suffix}", x, y) for suffix, x, y in
              (("FL", -HALF_TRACK, FRONT_Y), ("FR", HALF_TRACK, FRONT_Y), ("RL", -HALF_TRACK, REAR_Y),
               ("RR", HALF_TRACK, REAR_Y))]
    lib.bake([lod0, *wheels], [lod0, *wheels], dirt=0.45, grime=0.1)
    lib.bake([lod1], [lod1], dirt=0.35)
    lib.bake([lod2], [lod2], dirt=0.3)
    lib.collision_box("COL_Tempo_Body", (0, 0.03, 1.05), (1.56, 3.4, 1.6))
    lib.empty("SOCKET_Exhaust", (0.5, -1.7, 0.35))
    lib.empty("SOCKET_HeadlightL", (-0.48, 1.75, 0.82))
    lib.empty("SOCKET_HeadlightR", (0.48, 1.75, 0.82))
