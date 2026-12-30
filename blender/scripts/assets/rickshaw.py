"""Autorickshaw in the common black-and-yellow scheme. Original design, no branding. Nose +Y."""
import math

from mathutils import Vector, noise

import lib

NAME = "VEH_Rickshaw"
RADIUS, FRONT_Y, REAR_Y, HALF_TRACK = 0.2, 1.0, -0.95, 0.575
BLACK, YELLOW, STEEL, DARK, SEAT = 0x141517, 0xF2B50A, 0xBFC3C9, 0x0E0F10, 0x3A1F18


def section(y, half, low, high, points=4):
    """A rounded rectangle across the vehicle."""
    r = min(0.09, half * 0.4, (high - low) * 0.35)
    ring = []
    for cx, cz, start in ((half - r, high - r, 0), (-(half - r), high - r, 1), (-(half - r), low + r, 2),
                          (half - r, low + r, 3)):
        for i in range(points + 1):
            a = (start + i / points) * math.pi / 2
            ring.append(Vector((cx + math.cos(a) * r, y, cz + math.sin(a) * r)))
    return ring


def body(b, points):
    b.loft([section(*s, points) for s in ((-1.3, 0.56, 0.4, 0.78), (-1.24, 0.63, 0.3, 0.84), (-1.1, 0.65, 0.24, 0.87),
                                          (-0.6, 0.65, 0.24, 0.87), (-0.48, 0.64, 0.24, 0.5))], "PaintedMetal", BLACK)
    b.box((0, 0.08, 0.27), (1.18, 1.16, 0.075), "PaintedMetal", 0x2A2C30, bevel=0.02)
    for i in range(5):
        b.box((-0.4 + i * 0.2, 0.12, 0.314), (0.035, 0.9, 0.012), "Matte", DARK)
    b.loft([section(*s, points) for s in ((0.6, 0.56, 0.24, 0.98), (0.72, 0.55, 0.25, 1.03), (0.9, 0.45, 0.29, 1.04),
                                          (1.05, 0.33, 0.36, 1.0), (1.17, 0.22, 0.45, 0.91), (1.23, 0.14, 0.55, 0.8))],
           "PaintedMetal", BLACK)


def roof(b, rows, points, wrinkle):
    path = [(-1.28, 0.6, 1.3, 1.58), (-1.18, 0.66, 1.5, 1.72), (-0.95, 0.67, 1.62, 1.78), (-0.3, 0.665, 1.66, 1.83),
            (0.3, 0.64, 1.65, 1.81), (0.62, 0.6, 1.63, 1.77), (0.76, 0.56, 1.6, 1.7)]
    rings = []
    for i in range(rows + 1):
        t = i / rows * (len(path) - 1)
        a, c = path[int(t)], path[min(int(t) + 1, len(path) - 1)]
        f = t - int(t)
        y, half, low, high = (a[k] + (c[k] - a[k]) * f for k in range(4))
        ring = section(y, half, low, high, points)
        # Sagging, creased canvas between the frame hoops.
        rings.append([p + Vector((0, 0, wrinkle * (noise.noise(p * 7) + 0.6 * noise.noise(p * 19) - 0.6 * abs(math.sin(y * 4.6)))))
                      for p in ring])
    b.loft(rings, "Fabric", YELLOW)


def frame(b):
    for x in (-1, 1):
        b.tube([(x * 0.53, 0.72, 1.0), (x * 0.55, 0.62, 1.66)], 0.028, "PaintedMetal", DARK, 6)
        b.tube([(x * 0.61, -0.5, 0.8), (x * 0.62, -0.5, 1.68)], 0.028, "PaintedMetal", DARK, 6)
        b.tube([(x * 0.62, -1.12, 0.84), (x * 0.63, -1.16, 1.5)], 0.03, "PaintedMetal", DARK, 6)
        b.tube([(x * 0.62, 0.62, 1.66), (x * 0.645, -0.5, 1.68), (x * 0.63, -1.15, 1.55)], 0.016, "PaintedMetal", DARK, 6)


def lamps(b):
    b.lathe((0, 1.235, 0.69), [(-0.02, 0.095), (0.035, 0.1), (0.045, 0.082), (0.02, 0.075)], "Chrome", STEEL, "y", 20)
    b.lathe((0, 1.25, 0.69), [(0, 0.075), (0.028, 0.05), (0.04, 0.001)], "LampFront", 0xFFFFFF, "y", 20)
    for x in (-1, 1):
        b.box((x * 0.43, 1.02, 0.78), (0.09, 0.08, 0.07), "LampRear", 0xFF9A20, bevel=0.025)
        b.box((x * 0.46, -1.306, 0.62), (0.1, 0.03, 0.16), "LampRear", 0xA30F12, bevel=0.018)
        b.box((x * 0.46, -1.306, 0.5), (0.1, 0.03, 0.06), "LampRear", 0xFFB02E, bevel=0.012)


def details(b):
    # Windscreen with its rubber seal and a single wiper.
    b.panel([[Vector((x, 0.725, 1.07)) for x in (-0.5, 0.5)], [Vector((x, 0.632, 1.62)) for x in (-0.52, 0.52)]],
            "Glass", (0, 1, 0.2))
    b.tube([(-0.53, 0.73, 1.05), (0.53, 0.73, 1.05), (0.55, 0.63, 1.64), (-0.55, 0.63, 1.64)], 0.022, "Matte", DARK, 6,
           loop=True)
    b.tube([(0.03, 0.75, 1.08), (-0.16, 0.71, 1.36)], 0.008, "Matte", DARK)
    # Rear curtain with its window.
    b.box((0, -1.17, 1.28), (1.22, 0.025, 0.66), "Fabric", BLACK, bevel=0.008, cuts=3)
    b.box((0, -1.188, 1.36), (0.64, 0.008, 0.24), "Glass")
    b.tube([(-0.33, -1.19, 1.23), (0.33, -1.19, 1.23), (0.33, -1.19, 1.49), (-0.33, -1.19, 1.49)], 0.012, "Fabric",
           YELLOW, 5, loop=True)
    # Passenger bench: ribbed cushions.
    b.box((0, -0.82, 0.93), (1.12, 0.44, 0.12), "Matte", SEAT, bevel=0.045)
    for i in range(6):
        b.box((-0.45 + i * 0.18, -1.035, 1.2), (0.17, 0.11, 0.42), "Matte", SEAT, turn=(0.12, 0, 0), bevel=0.05)
    b.tube([(-0.57, -0.56, 1.03), (0.57, -0.56, 1.03)], 0.016, "Chrome", STEEL, 6)
    # Driver: seat, partition rail, dashboard, dial, handlebar with grips and levers, fare meter.
    b.box((0, -0.02, 0.64), (0.4, 0.34, 0.1), "Matte", SEAT, bevel=0.04)
    b.box((0, 0.02, 0.46), (0.3, 0.24, 0.3), "PaintedMetal", 0x2A2C30, bevel=0.02)
    b.tube([(-0.6, -0.4, 0.5), (-0.6, -0.4, 1.12), (0.6, -0.4, 1.12), (0.6, -0.4, 0.5)], 0.018, "Chrome", STEEL, 6)
    b.box((0, 0.66, 0.98), (0.74, 0.12, 0.13), "Matte", DARK, bevel=0.04)
    b.cylinder((0, 0.595, 1.015), 0.062, 0.02, "Chrome", STEEL, "y", 18, 0.004)
    b.cylinder((0, 0.583, 1.015), 0.049, 0.006, "Matte", 0xE8E4D8, "y", 18)
    b.tube([(0, 0.578, 1.015), (0.03, 0.578, 1.04)], 0.004, "LampRear", 0xA30F12)
    b.tube([(0, 0.66, 0.8), (0, 0.5, 1.0)], 0.028, "PaintedMetal", DARK, 6)
    b.tube([(-0.34, 0.45, 1.05), (-0.14, 0.5, 1.0), (0.14, 0.5, 1.0), (0.34, 0.45, 1.05)], 0.018, "Chrome", STEEL, 6)
    for x in (-1, 1):
        b.tube([(x * 0.26, 0.47, 1.033), (x * 0.37, 0.443, 1.058)], 0.027, "Matte", DARK, 10)
        b.tube([(x * 0.24, 0.52, 1.03), (x * 0.36, 0.5, 1.045)], 0.008, "Chrome", STEEL, 5)
    b.box((-0.45, 0.63, 1.17), (0.19, 0.1, 0.13), "PaintedMetal", 0x2F3237, bevel=0.02)  # fare meter
    b.quad([(-0.535, 0.578, 1.143), (-0.365, 0.578, 1.143), (-0.365, 0.578, 1.2), (-0.535, 0.578, 1.2)], "Plate",
           (0, -1, 0), row=1, rows=4)
    b.cylinder((-0.45, 0.63, 1.26), 0.025, 0.045, "LampRear", 0xA30F12, "z", 10, 0.008)
    b.tube([(-0.45, 0.66, 1.1), (-0.52, 0.66, 1.05)], 0.012, "Chrome", STEEL)
    for x in (-1, 1):  # mirrors on arms bolted to the screen posts
        b.tube([(x * 0.54, 0.69, 1.2), (x * 0.66, 0.74, 1.24)], 0.011, "PaintedMetal", DARK, 6)
        b.box((x * 0.69, 0.74, 1.24), (0.07, 0.04, 0.12), "Matte", DARK, bevel=0.022)
        b.box((x * 0.69, 0.718, 1.24), (0.055, 0.006, 0.1), "Chrome", 0xB8C4CF)
        b.box((x * 0.657, -0.84, 0.66), (0.012, 0.6, 0.075), "Paint", YELLOW, bevel=0.004)
        b.box((x * 0.657, -0.84, 0.5), (0.012, 0.6, 0.022), "Paint", YELLOW, bevel=0.003)
    b.quad([(-0.19, -1.312, 0.42), (0.19, -1.312, 0.42), (0.19, -1.312, 0.52), (-0.19, -1.312, 0.52)], "Plate",
           (0, -1, 0), row=0, rows=4)
    b.tube([(-0.6, -1.33, 0.34), (-0.4, -1.36, 0.33), (0.4, -1.36, 0.33), (0.6, -1.33, 0.34)], 0.024, "Chrome", STEEL, 6)
    b.tube([(0.4, -1.1, 0.26), (0.45, -1.33, 0.24)], 0.03, "PaintedMetal", 0x55585E, 10)


def mudguard(b, x, y, width, radius, start, end, colour=BLACK):  # painted steel
    rings = []
    for i in range(15):
        a = start + (end - start) * i / 14
        inner, outer = radius, radius + 0.022
        rings.append([Vector((x + dx, y + math.cos(a) * r, RADIUS + math.sin(a) * r))
                      for dx, r in ((-width / 2, inner), (-width / 2, outer - 0.008), (0, outer + 0.012),
                                    (width / 2, outer - 0.008), (width / 2, inner))])
    b.loft(rings, "PaintedMetal", colour)


def suspension(b):
    mudguard(b, 0, FRONT_Y, 0.19, 0.235, 0.15, 2.9)
    for x in (-1, 1):
        mudguard(b, x * HALF_TRACK, REAR_Y, 0.17, 0.235, 0.25, 2.89)
        # Front fork legs with coil springs.
        b.tube([(x * 0.085, 1.0, RADIUS), (x * 0.085, 0.9, 0.62)], 0.018, "Chrome", STEEL, 6)
        coil = []
        for i in range(49):
            t = i / 48
            a = t * 7 * math.tau
            base = Vector((x * 0.085, 1.0 - 0.1 * t, RADIUS + (0.62 - RADIUS) * t))
            coil.append(base + Vector((math.cos(a) * 0.033, math.sin(a) * 0.033, 0)))
        b.tube(coil[12:40], 0.0065, "PaintedMetal", 0x8E2F28, 4)
        # Trailing arms at the back.
        b.tube([(x * 0.3, -0.7, 0.3), (x * 0.5, REAR_Y, RADIUS)], 0.028, "PaintedMetal", 0x33363B, 8)
        b.tube([(x * 0.44, -0.93, 0.23), (x * 0.44, -0.86, 0.45)], 0.03, "PaintedMetal", 0x8E2F28, 8)


def wheel(name, x, y):
    b = lib.Builder()
    tyre = [(-0.045, 0.125), (-0.062, 0.145), (-0.062, 0.175), (-0.045, 0.197), (-0.02, 0.2), (-0.014, 0.191),
            (-0.008, 0.2), (0.008, 0.2), (0.014, 0.191), (0.02, 0.2), (0.045, 0.197), (0.062, 0.175), (0.062, 0.145),
            (0.045, 0.125)]
    b.lathe((x, y, RADIUS), tyre, "Matte", 0x141517, "x", 18, closed=True)
    for side in (-1, 1):
        profile = [(side * o, r) for o, r in ((0.04, 0.128), (0.056, 0.124), (0.05, 0.1), (0.03, 0.075), (0.052, 0.04),
                                              (0.06, 0.001))]
        b.lathe((x, y, RADIUS), profile, "Chrome", 0xAEB3B9, "x", 14)
        for k in range(3):
            a = k / 3 * math.tau
            b.cylinder((x + side * 0.05, y + math.cos(a) * 0.082, RADIUS + math.sin(a) * 0.082), 0.011, 0.012, "Matte",
                       DARK, "x", 6)
    return b.object(name, (x, y, RADIUS))


def build(_spec):
    main = lib.Builder()
    body(main, 5)
    roof(main, 18, 3, 0.014)
    frame(main)
    lamps(main)
    details(main)
    suspension(main)
    lod0 = main.object(f"{NAME}_LOD0", smooth=42)

    mid = lib.Builder()
    body(mid, 2)
    roof(mid, 8, 2, 0.008)
    frame(mid)
    lamps(mid)
    mid.box((0, -1.17, 1.28), (1.22, 0.025, 0.66), "Fabric", BLACK)
    mid.box((0, -0.84, 0.95), (1.1, 0.42, 0.14), "Matte", SEAT)
    mudguard(mid, 0, FRONT_Y, 0.19, 0.235, 0.15, 2.9)
    lod1 = mid.object(f"{NAME}_LOD1", smooth=42)

    far = lib.Builder()
    body(far, 1)
    far.box((0, -0.27, 1.71), (1.3, 1.98, 0.17), "Fabric", YELLOW)
    far.box((0, -1.17, 1.22), (1.2, 0.04, 0.84), "Fabric", BLACK)
    lod2 = far.object(f"{NAME}_LOD2")

    wheels = [wheel(f"{NAME}_Wheel{suffix}", x, y)
              for suffix, x, y in (("F", 0.0, FRONT_Y), ("RL", -HALF_TRACK, REAR_Y), ("RR", HALF_TRACK, REAR_Y))]
    lib.bake([lod0, *wheels], [lod0, *wheels], dirt=0.4, grime=0.09)
    lib.bake([lod1], [lod1], dirt=0.35)
    lib.bake([lod2], [lod2], dirt=0.3)

    lib.collision_box("COL_Rickshaw_Body", (0, -0.03, 1.0), (1.3, 2.5, 1.6))
    lib.empty("SOCKET_Exhaust", (0.45, -1.33, 0.24))
    lib.empty("SOCKET_HeadlightL", (-0.02, 1.27, 0.69))
    lib.empty("SOCKET_HeadlightR", (0.02, 1.27, 0.69))
    lib.empty("SOCKET_Driver", (0, -0.02, 0.72))
    lib.empty("SOCKET_Camera", (0, 0.3, 1.45))
