"""Roadside vada pav stall: painted cart, fabric awning, stove and kadai, steel pots, chutneys, a glass
food case and an original Marathi signboard. Front +Y."""
import math
import random

from mathutils import Vector, noise

import lib

NAME = "ENV_VadaPavStall_A"
BLUE, STEEL, DARK, RED, CREAM = 0x2A6FB0, 0xC4C9CF, 0x1D1B19, 0xB8352A, 0xEFE3C4


def cart(b):
    b.box((0, 0, 0.6), (1.8, 0.82, 0.56), "PaintedMetal", BLUE, bevel=0.025, cuts=3)
    b.box((0, 0, 0.905), (1.94, 0.98, 0.05), "Chrome", STEEL, bevel=0.012)
    b.box((0, 0.416, 0.6), (1.55, 0.008, 0.34), "PaintedMetal", CREAM, bevel=0.003)
    b.box((0, 0.423, 0.6), (1.4, 0.008, 0.1), "PaintedMetal", RED, bevel=0.003)
    for x in (-0.66, 0.66):
        for y in (-0.45, 0.45):
            out = math.copysign(1, y)
            b.lathe((x, y, 0.23), [(-0.035, 0.17), (-0.04, 0.21), (-0.022, 0.23), (0.022, 0.23), (0.04, 0.21),
                                   (0.035, 0.17)], "Matte", DARK, "y", 16, closed=True)
            b.cylinder((x, y, 0.23), 0.045, 0.085, "Chrome", STEEL, "y", 10)
            for k in range(4):
                b.box((x, y + out * 0.01, 0.23), (0.34, 0.015, 0.022), "Chrome", 0x8A8F96, turn=(0, k * math.pi / 4, 0))


def awning(b, stripes, posts=True):
    if posts:
        for x in (-0.93, 0.93):
            for y in (-0.45, 0.45):
                b.tube([(x, y, 0.9), (x, y, 2.17 - y * 0.12)], 0.022, "Chrome", 0x8D949C, 8)
    width = 2.24 / stripes
    for i in range(stripes):
        x = -1.12 + width * (i + 0.5)
        colour = RED if i % 2 == 0 else CREAM
        rows = []
        for k in range(5):
            y = -0.62 + k * 0.33
            sag = 0.02 * math.sin(k * 2.1 + i) - 0.012 * (k % 2)
            rows.append([Vector((x + dx, y, 2.25 - y * 0.12 + sag)) for dx in (-width / 2, width / 2)])
        b.panel(rows, "Fabric", (0, 0, 1), colour)
        b.panel([[Vector((p.x, p.y, p.z - 0.006)) for p in row] for row in rows], "Fabric", (0, 0, -1), colour)
        front = rows[-1]
        b.quad([front[0] + Vector((0, 0, -0.13)), front[1] + Vector((0, 0, -0.13)), front[1], front[0]], "Fabric",
               (0, 1, 0), tint=colour)


def signboard(b):
    b.box((0, 0.6, 2.52), (2.06, 0.05, 0.33), "PaintedMetal", 0x6D4B2A, bevel=0.012)
    b.quad([(1.0, 0.628, 2.382), (-1.0, 0.628, 2.382), (-1.0, 0.628, 2.658), (1.0, 0.628, 2.658)], "Signs",
           (0, 1, 0), row=0)
    for x in (-0.9, 0.9):
        b.tube([(x, 0.56, 2.15), (x, 0.57, 2.4)], 0.016, "Chrome", 0x8D949C, 6)


def pot(b, x, y, radius, height, lid=True):
    z = 0.93
    b.lathe((x, y, z), [(0, radius * 0.86), (0.02, radius), (height, radius * 1.02), (height + 0.012, radius * 1.08),
                        (height, radius * 0.93), (0.03, radius * 0.9), (0.02, 0.001)], "Chrome", STEEL, "z", 18)
    if lid:
        b.lathe((x, y, z + height + 0.012), [(0, radius * 1.02), (0.015, radius * 0.9), (0.035, radius * 0.4),
                                             (0.04, 0.001)], "Chrome", STEEL, "z", 18)
        b.cylinder((x, y, z + height + 0.065), 0.018, 0.03, "Matte", DARK, "z", 8, 0.006)


def vada(b, x, y, z, rng):
    size = rng.uniform(0.034, 0.042)
    rings = []
    for i in range(5):
        a = -math.pi / 2 + math.pi * i / 4
        r = max(0.004, math.cos(a) * size)
        ring = []
        for k in range(9):
            t = k / 9 * math.tau
            p = Vector((x + math.cos(t) * r, y + math.sin(t) * r, z + math.sin(a) * size * 0.8))
            ring.append(p + Vector((noise.noise(p * 40), noise.noise(p * 47), noise.noise(p * 53))) * 0.008)
        rings.append(ring)
    b.loft(rings, "Matte", rng.choice((0xC8821F, 0xD6962C, 0xB97318)))


def counter(b):
    rng = random.Random(5)
    # Stove, gas cylinder, kadai of oil with vadas frying, a slotted spoon.
    b.box((-0.6, 0.02, 0.965), (0.46, 0.42, 0.07), "PaintedMetal", 0x26282C, bevel=0.012)
    for x in (-0.74, -0.46):
        b.cylinder((x, 0.245, 0.965), 0.025, 0.035, "Matte", DARK, "y", 10, 0.006)
    b.lathe((-0.6, 0.02, 1.02), [(0, 0.05), (0.03, 0.18), (0.09, 0.27), (0.115, 0.295), (0.1, 0.27), (0.045, 0.17),
                                 (0.022, 0.001)], "PaintedMetal", 0x34302B, "z", 22)
    b.cylinder((-0.6, 0.02, 1.085), 0.235, 0.006, "Paint", 0xB87A12, "z", 22)
    for i in range(6):
        a = i / 6 * math.tau
        vada(b, -0.6 + math.cos(a) * 0.12, 0.02 + math.sin(a) * 0.12, 1.1, rng)
    for x in (-0.3, 0.3):
        b.tube([(-0.6 + x * 1.0, 0.02, 1.13), (-0.6 + x * 1.18, 0.02, 1.15)], 0.012, "PaintedMetal", DARK, 6)
    b.tube([(-0.52, 0.1, 1.1), (-0.38, 0.28, 1.26), (-0.3, 0.38, 1.3)], 0.009, "Chrome", STEEL, 6)
    b.cylinder((-0.7, -0.6, 0.34), 0.16, 0.52, "PaintedMetal", RED, "z", 18, 0.07)
    b.cylinder((-0.7, -0.6, 0.64), 0.07, 0.09, "PaintedMetal", RED, "z", 12, 0.02)
    b.tube([(-0.7, -0.6, 0.68), (-0.72, -0.5, 0.85), (-0.6, -0.22, 0.96)], 0.012, "Matte", DARK, 6)
    # Tray of pav, fried vadas, green and red chutney, dry garlic chutney.
    b.box((0.05, 0.14, 0.945), (0.55, 0.4, 0.025), "Chrome", STEEL, bevel=0.008)
    for row, count in enumerate((4, 3, 2)):
        for col in range(count):
            b.box((-0.13 + col * 0.122 + row * 0.061, 0.14, 0.995 + row * 0.068), (0.116, 0.3, 0.07), "Matte",
                  rng.choice((0xE8C98C, 0xDDB873, 0xEFD49C)), bevel=0.03)
    for i, (x, colour) in enumerate(((0.45, 0x4E7A22), (0.6, 0x8E1F14), (0.75, 0xC4571C))):
        b.lathe((x, 0.3, 0.93), [(0, 0.05), (0.075, 0.068), (0.082, 0.072), (0.07, 0.06), (0.02, 0.001)], "Chrome",
                STEEL, "z", 14)
        b.cylinder((x, 0.3, 0.99), 0.06, 0.012, "Matte", colour, "z", 14)
        b.tube([(x + 0.02, 0.3, 0.995), (x + 0.09, 0.36, 1.08)], 0.007, "Chrome", STEEL, 5)
    # Glass display case with a heap of vadas.
    cx, cy = 0.62, -0.14
    b.box((cx, cy, 0.945), (0.52, 0.36, 0.03), "Chrome", STEEL, bevel=0.008)
    for x in (-0.255, 0.255):
        for y in (-0.175, 0.175):
            b.box((cx + x, cy + y, 1.11), (0.018, 0.018, 0.32), "Chrome", STEEL)
    b.box((cx, cy, 1.275), (0.53, 0.37, 0.018), "Chrome", STEEL, bevel=0.004)
    b.box((cx, cy + 0.17, 1.11), (0.5, 0.004, 0.3), "Glass")
    for x in (-0.25, 0.25):
        b.box((cx + x, cy, 1.11), (0.004, 0.33, 0.3), "Glass")
    for level, count in ((0, 5), (1, 3)):
        for i in range(count):
            vada(b, cx - 0.17 + i * 0.085 + level * 0.085, cy + 0.03 * ((i + level) % 2), 0.99 + level * 0.055, rng)
    pot(b, -0.05, -0.24, 0.13, 0.22)
    pot(b, 0.22, -0.28, 0.085, 0.14)
    pot(b, -0.85, -0.3, 0.075, 0.2, False)
    b.tube([(-0.85, -0.3, 1.1), (-0.8, -0.26, 1.33)], 0.008, "Chrome", STEEL, 5)
    b.box((0.85, 0.05, 0.945), (0.14, 0.22, 0.03), "Fabric", 0xD8D2C0, bevel=0.008)  # paper for wrapping
    for x in (-0.55, 0.0, 0.55):  # hanging lamps
        b.tube([(x, 0.25, 2.18), (x, 0.25, 1.82)], 0.004, "Matte", DARK)
        b.lathe((x, 0.25, 1.76), [(0, 0.001), (0.006, 0.03), (0.035, 0.038), (0.06, 0.016), (0.065, 0.001)],
                "LampFront", 0xFFFFFF, "z", 10)


def build(_spec):
    main = lib.Builder()
    cart(main)
    awning(main, 10)
    signboard(main)
    counter(main)
    lod0 = main.object(f"{NAME}_LOD0", smooth=40)

    mid = lib.Builder()
    cart_box = mid
    cart_box.box((0, 0, 0.6), (1.8, 0.82, 0.56), "PaintedMetal", BLUE)
    mid.box((0, 0, 0.905), (1.94, 0.98, 0.05), "Chrome", STEEL)
    for x in (-0.66, 0.66):
        for y in (-0.45, 0.45):
            mid.cylinder((x, y, 0.23), 0.23, 0.07, "Matte", DARK, "y", 10)
    awning(mid, 5)
    signboard(mid)
    mid.cylinder((-0.6, 0.02, 1.02), 0.28, 0.1, "PaintedMetal", 0x34302B, "z", 10)
    mid.box((0.62, -0.14, 1.11), (0.52, 0.36, 0.32), "Glass")
    mid.box((0.05, 0.14, 1.03), (0.46, 0.3, 0.16), "Matte", 0xE0BF80)
    lod1 = mid.object(f"{NAME}_LOD1", smooth=40)

    far = lib.Builder()
    far.box((0, 0, 0.55), (1.9, 0.95, 0.75), "PaintedMetal", BLUE)
    far.box((0, 0.05, 2.22), (2.24, 1.3, 0.06), "Fabric", RED)
    signboard(far)
    for x in (-0.93, 0.93):
        far.box((x, 0, 1.55), (0.05, 0.05, 1.3), "Chrome", STEEL)
    lod2 = far.object(f"{NAME}_LOD2")

    lib.bake([lod0], [lod0], dirt=0.35, strength=0.65)
    lib.bake([lod1], [lod1], dirt=0.3)
    lib.bake([lod2], [lod2], dirt=0.25)
    lib.collision_box("COL_VadaPavStall_Body", (0, 0, 0.5), (1.9, 0.95, 1.0))
