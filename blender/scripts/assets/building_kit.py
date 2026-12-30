"""Building kit: weathered facades on a 3.0 m grid with 3.1 m floors, shop signs, street pieces.
Fronts face +Y; each origin is bottom centre. Walls are near-white so the game can tint each building."""
import math
import random

from mathutils import Vector

import lib

W, H, D, SPACING, COLUMNS = 3.0, 3.1, 0.3, 3.6, 6
WALL, TRIM, DARK, METAL, WOOD = 0xF1EDE3, 0xE9E3D3, 0x1C1D20, 0x8D949C, 0x7A4E2D
GOODS = (0xB5342A, 0xD9A522, 0x2F6E8F, 0x3E7D4F, 0xE8E2D0, 0x8A3F77, 0xD2691E)


class Module:
    """One kit piece at one level of detail. The same drawing code serves all three: the far levels
    drop bevels, wall subdivisions and whatever is too small to see at that distance."""

    def __init__(self, x, up, level=0):
        self.b, self.x, self.up, self.level = lib.Builder(lean=level > 0), x, up, level
        self.thin = 0
        self.rng = random.Random(int(x * 10 + up * 100))

    def at(self, p):
        return (p[0] + self.x, p[1], p[2] + self.up)

    def box(self, centre, size, mat, tint=0xFFFFFF, **kw):
        if self.level:
            a, b = sorted(size)[1:]
            if a * b < (0.02, 0.15)[self.level - 1]:
                return
            if self.level == 1 and a * b < 0.06:  # small clutter: every other piece
                self.thin += 1
                if self.thin % 2 == 0:
                    return
            kw.pop("bevel", None)
            kw["cuts"] = min(kw.get("cuts", 0), 2 - self.level)
        self.b.box(self.at(centre), size, mat, tint, **kw)

    def cyl(self, centre, radius, depth, mat, tint=0xFFFFFF, **kw):
        if self.level:
            if radius < (0.1, 0.3)[self.level - 1]:
                return
            kw.pop("bevel", None)
            kw["segments"] = min(kw.get("segments", 20), 8)
        self.b.cylinder(self.at(centre), radius, depth, mat, tint, **kw)

    def tube(self, path, radius, mat="Matte", tint=DARK, segments=4):
        if self.level == 2:
            return
        if self.level == 1:
            if radius < 0.009:
                return
            if radius < 0.02:  # rows of bars: every other one is enough at a distance
                self.thin += 1
                if self.thin % 2 == 0:
                    return
            path, segments = [path[0], *path[1:-1:2], path[-1]] if len(path) > 4 else path, 3
        self.b.tube([self.at(p) for p in path], radius, mat, tint, segments)

    def wall(self, colour=WALL):
        """A shell with its own floor slab band; cut into a grid so shading and dirt have somewhere to go."""
        self.box((0, -D / 2, H / 2), (W, D, H), "Plaster", colour, cuts=3)
        self.box((0, 0.045, H - 0.09), (W, 0.09, 0.18), "Plaster", TRIM, bevel=0.015, segments=1, cuts=2)

    def window(self, x, z, width=1.0, height=1.2):
        self.box((x, 0.004, z), (width + 0.16, 0.012, height + 0.16), "Matte", 0x8F877A)  # stain round the frame
        for dx in (-width / 2, width / 2):
            self.box((x + dx, 0.03, z), (0.055, 0.055, height + 0.05), "Matte", TRIM, bevel=0.008, segments=1)
        for dz in (-height / 2, height / 2):
            self.box((x, 0.03, z + dz), (width + 0.05, 0.055, 0.055), "Matte", TRIM, bevel=0.008, segments=1)
        self.box((x, 0.016, z), (width, 0.012, height), "Glass")
        self.box((x, 0.03, z), (0.035, 0.03, height), "Matte", TRIM)
        self.box((x, 0.03, z + height * 0.18), (width, 0.03, 0.03), "Matte", TRIM)
        self.box((x, 0.07, z - height / 2 - 0.05), (width + 0.2, 0.13, 0.06), "Plaster", TRIM)  # sill

    def done(self, name, smooth=35):
        return self.b.object(name, (self.x, 0, self.up), smooth=smooth)


def shutter(m):
    m.wall()
    m.box((0, 0.006, 1.2), (2.56, 0.012, 2.4), "Matte", DARK)
    for i in range(14):
        z = 0.09 + i * 0.168
        m.box((0, 0.036, z), (2.46, 0.03, 0.155), "PaintedMetal", 0x3F7D6B, bevel=0.013, segments=1)
    m.box((0, 0.1, 2.5), (2.7, 0.2, 0.22), "PaintedMetal", 0x9AA1A8, bevel=0.03)
    for x in (-1.27, 1.27):
        m.box((x, 0.055, 1.2), (0.07, 0.09, 2.4), "PaintedMetal", 0x70777E)
    for x in (-0.55, 0.55):
        m.box((x, 0.06, 0.2), (0.09, 0.04, 0.12), "Chrome", 0x8D949C, bevel=0.01)
    m.box((0, 0.17, 0.05), (2.7, 0.34, 0.1), "Plaster", 0xB9B1A2)  # step


def shop(m):
    m.wall()
    m.box((0, 0.006, 1.2), (2.56, 0.012, 2.4), "Matte", 0x151312)
    m.box((0, 0.24, 0.48), (2.34, 0.4, 0.96), "Matte", WOOD, bevel=0.02, segments=1)
    m.box((0, 0.26, 0.985), (2.46, 0.5, 0.045), "Matte", 0x3A2A1C, bevel=0.01, segments=1)
    for x in (-0.78, 0, 0.78):
        m.box((x, 0.448, 0.5), (0.68, 0.012, 0.7), "PaintedMetal", 0x2F6E8F)
    for level in range(3):
        z = 1.3 + level * 0.36
        m.box((0, 0.07, z), (2.4, 0.13, 0.03), "Matte", WOOD)
        x = -1.14
        while x < 1.02:
            width, height = m.rng.uniform(0.09, 0.19), m.rng.uniform(0.13, 0.27)
            colour = m.rng.choice(GOODS)
            if m.rng.random() < 0.3:
                m.cyl((x + width / 2, 0.08, z + 0.015 + height / 2), width / 2.3, height, "Matte", colour, segments=8)
            else:
                m.box((x + width / 2, 0.08, z + 0.015 + height / 2), (width, 0.09, height), "Matte", colour)
            x += width + 0.025
    for x in (-0.8, 0.0, 0.8):  # jars on the counter
        m.cyl((x, 0.3, 1.12), 0.085, 0.22, "Glass", segments=8)
        m.cyl((x, 0.3, 1.07), 0.07, 0.11, "Matte", m.rng.choice(GOODS), segments=8)
        m.cyl((x, 0.3, 1.25), 0.07, 0.035, "Matte", 0xB5342A, segments=8)
    colour = m.rng.choice((0x3F7D6B, 0x8E2F28, 0x2A4E86))
    for i in range(10):  # striped canvas awning
        x = -1.26 + i * 0.28
        m.box((x, 0.34, 2.46), (0.28, 0.66, 0.025), "Fabric", colour if i % 2 == 0 else 0xE7DEC6, turn=(-0.3, 0, 0))
        m.box((x, 0.655, 2.3), (0.26, 0.012, 0.11), "Fabric", colour if i % 2 == 0 else 0xE7DEC6)


def gate(m):
    for x in (-1.35, 1.35):
        m.box((x, -D / 2, 1.3), (0.3, D, 2.6), "Plaster", 0xD9A08C, cuts=4)
        m.box((x, -D / 2, 2.65), (0.42, D + 0.12, 0.12), "Plaster", TRIM, bevel=0.02, segments=1)
        m.cyl((x, -D / 2, 2.82), 0.11, 0.2, "LampFront", segments=10, bevel=0.04)
    m.wall_above = None
    m.box((0, -D - 0.05, H / 2), (2.4, 0.06, H), "Plaster", 0x6C675E, cuts=3)  # dim passage behind
    m.box((0, -D / 2, H - 0.25), (2.4, D, 0.5), "Plaster", WALL, cuts=2)
    for i in range(17):
        x = -1.12 + i * 0.14
        m.tube([(x, -0.1, 0.08), (x, -0.1, 2.05 + 0.12 * math.sin(math.pi * i / 16))], 0.016, "PaintedMetal", 0x2B2D31)
    for z in (0.25, 1.85):
        m.box((0, -0.1, z), (2.4, 0.05, 0.07), "PaintedMetal", 0x2B2D31)


def plain_window(m):
    m.wall()
    for x in (-0.7, 0.7):
        m.window(x, 1.6)
        m.box((x, 0.17, 2.35), (1.34, 0.36, 0.07), "Plaster", TRIM, turn=(-0.12, 0, 0), bevel=0.012, segments=1)
        m.box((x, 0.006, 2.18), (1.3, 0.012, 0.24), "Matte", 0x9B9488)  # damp under the shade
    m.box((0.02, 0.005, 0.5), (1.5, 0.01, 0.5), "Matte", 0xC9BFAE)  # repair patch


def balcony(m):
    m.wall(0xF4E4DA)
    m.window(0, 1.2, 1.6, 2.1)
    m.box((0, 0.46, 0.07), (2.82, 0.92, 0.14), "Plaster", TRIM, bevel=0.02, segments=1, cuts=3)
    for i in range(21):
        m.tube([(-1.36 + i * 0.136, 0.87, 0.14), (-1.36 + i * 0.136, 0.87, 1.08)], 0.012, "PaintedMetal", 0x6E757D)
    for x in (-1.37, 1.37):
        for y in (0.2, 0.45, 0.68):
            m.tube([(x, y, 0.14), (x, y, 1.08)], 0.012, "PaintedMetal", 0x6E757D)
        m.tube([(x, 0.0, 1.1), (x, 0.87, 1.1)], 0.028, "PaintedMetal", 0x6E757D, 6)
    m.tube([(-1.37, 0.87, 1.1), (1.37, 0.87, 1.1)], 0.028, "PaintedMetal", 0x6E757D, 6)
    m.tube([(-1.3, 0.6, 1.95), (1.3, 0.6, 1.92)], 0.006, "Matte", DARK)  # clothes line
    x = -1.0
    for colour in (0xB5342A, 0x2F6E8F, 0xE8E2D0, 0x3E7D4F):
        width = m.rng.uniform(0.25, 0.42)
        drop = m.rng.uniform(0.4, 0.65)
        m.box((x + width / 2, 0.6, 1.93 - drop / 2), (width, 0.012, drop), "Fabric", colour)
        x += width + 0.14
    for x in (-1.0, 1.05):  # pots
        m.cyl((x, 0.7, 0.27), 0.11, 0.24, "Matte", 0xA5542F, segments=10, bevel=0.02)
        m.box((x, 0.7, 0.48), (0.2, 0.2, 0.2), "Matte", 0x3E7D4F, bevel=0.08, segments=2)


def grill(m):
    m.wall()
    m.window(0, 1.6, 1.8, 1.3)
    for i in range(13):
        x = -0.99 + i * 0.165
        m.tube([(x, 0.04, 0.9), (x, 0.4, 0.9), (x, 0.4, 2.3), (x, 0.04, 2.3)], 0.011, "PaintedMetal", 0x33363B)
    for z in (0.9, 1.6, 2.3):
        m.tube([(-0.99, 0.04, z), (-0.99, 0.4, z), (0.99, 0.4, z), (0.99, 0.04, z)], 0.016, "PaintedMetal", 0x33363B)
    m.box((0, 0.25, 2.34), (2.1, 0.45, 0.025), "PaintedMetal", 0x7A8187, turn=(-0.14, 0, 0))
    m.box((0, 0.006, 0.55), (1.8, 0.012, 0.55), "Matte", 0x8E867A)  # rust streak area
    m.box((-0.5, 0.2, 1.02), (0.3, 0.22, 0.2), "Matte", 0xA5542F, bevel=0.03)


def parapet(m):
    m.box((0, -D / 2, 0.45), (W, D, 0.9), "Plaster", WALL, cuts=3)
    m.box((0, -D / 2, 0.95), (W, D + 0.14, 0.1), "Plaster", 0xB7AF9F, bevel=0.02, segments=1, cuts=2)
    m.box((0.3, 0.006, 0.68), (1.6, 0.012, 0.38), "Matte", 0x8C857A)


def stair_room(m):
    m.box((0, -1.2, 1.2), (2.4, 2.4, 2.4), "Plaster", WALL, cuts=4)
    m.box((0, -1.2, 2.45), (2.7, 2.7, 0.12), "Plaster", 0xB7AF9F, bevel=0.02, segments=1)
    m.box((-0.5, 0.02, 1.0), (0.8, 0.04, 2.0), "PaintedMetal", WOOD)


def water_tank(m):
    for x in (-0.45, 0.45):
        for y in (-0.45, 0.45):
            m.box((x, y, 0.3), (0.1, 0.1, 0.6), "PaintedMetal", METAL)
    m.cyl((0, 0, 1.25), 0.65, 1.3, "Matte", 0x17181B, segments=20, bevel=0.1)
    for z in (0.95, 1.25, 1.55):
        m.cyl((0, 0, z), 0.668, 0.035, "Matte", 0x17181B, segments=20)
    m.cyl((0, 0, 1.97), 0.25, 0.14, "Matte", 0x17181B, segments=14, bevel=0.03)


def ac_unit(m):
    m.box((0, 0.18, 0.3), (0.85, 0.32, 0.55), "PaintedMetal", 0xE4E1D8, bevel=0.035)
    m.cyl((-0.14, 0.34, 0.3), 0.21, 0.012, "Matte", DARK, axis="y", segments=18)
    for i in range(7):
        m.box((-0.14, 0.352, 0.14 + i * 0.053), (0.4, 0.008, 0.008), "Chrome", METAL)
    for x in (-0.3, 0.3):
        m.box((x, 0.17, 0.005), (0.05, 0.38, 0.04), "PaintedMetal", METAL)
    m.tube([(0.43, 0.1, 0.2), (0.52, 0.04, 0.05), (0.54, 0.04, -0.7), (0.5, 0.05, -1.6)], 0.014, "Matte", 0x2E2C29)
    m.box((0.5, 0.006, -1.9), (0.22, 0.012, 0.7), "Matte", 0x8E877B)  # drip stain


def pipe(m):
    m.tube([(0, 0.09, 0), (0, 0.09, H)], 0.052, "PaintedMetal", 0x8C8478, 10)
    for z in (0.4, 1.5, 2.6):
        m.box((0, 0.055, z), (0.17, 0.11, 0.05), "Matte", DARK)
    m.box((0, 0.006, 0.5), (0.3, 0.012, 1.0), "Matte", 0x7D766A)


def dish(m):
    m.tube([(0, 0, 0), (0, 0, 0.5)], 0.025, "PaintedMetal", METAL, 6)
    m.b.lathe(m.at((0, 0.06, 0.55)), [(-0.02, 0.001), (-0.012, 0.2), (0.03, 0.32), (0.045, 0.32), (0.005, 0.2),
                                      (0.0, 0.001)], "PaintedMetal", 0xE4E1D8, "y", 18, closed=True)
    m.tube([(0, 0.02, 0.3), (0, 0.42, 0.45)], 0.01)


def wiring(m):
    """Meter box and the usual tangle of cables across a facade."""
    m.box((-1.2, 0.07, 0.35), (0.3, 0.13, 0.4), "PaintedMetal", 0x8C9399, bevel=0.015)
    m.box((-1.2, 0.14, 0.4), (0.16, 0.012, 0.1), "Glass")
    for k in range(4):
        z, sag = 0.35 + k * 0.07, 0.1 + 0.09 * k
        path = []
        for i in range(9):
            t = i / 8
            path.append((-1.2 + t * 2.7, 0.06 + 0.012 * k, z + t * (0.3 - k * 0.12) - math.sin(t * math.pi) * sag))
        m.tube(path, 0.007)
    m.tube([(-1.2, 0.04, 0.55), (-1.21, 0.04, 2.3)], 0.012)


def poster(m):
    m.b.quad([m.at(p) for p in ((0.6, 0.07, 0.75), (-0.6, 0.07, 0.75), (-0.6, 0.07, 0.9), (0.6, 0.07, 0.9))],
             "Signs", (0, 1, 0), row=6)


def board(m):
    """A green direction board on two posts, towards the station."""
    for x in (-1.2, 1.2):
        m.cyl((x, 0, 1.4), 0.06, 2.8, "PaintedMetal", METAL, segments=10)
    m.box((0, 0.02, 3.0), (3.1, 0.08, 0.62), "PaintedMetal", 0x1F5B3A, bevel=0.02, segments=1)
    for facing in (1, -1):
        m.b.quad([m.at(p) for p in ((1.5 * facing, 0.02 + 0.042 * facing, 2.72), (-1.5 * facing, 0.02 + 0.042 * facing, 2.72),
                                    (-1.5 * facing, 0.02 + 0.042 * facing, 3.28), (1.5 * facing, 0.02 + 0.042 * facing, 3.28))],
                 "Signs", (0, facing, 0), row=14)


def sign(row):
    def draw(m):
        m.box((0, 0.1, 0.0), (2.9, 0.1, 0.46), "PaintedMetal", 0x55585E, bevel=0.015, segments=1)
        m.b.quad([m.at(p) for p in ((1.4, 0.152, -0.2), (-1.4, 0.152, -0.2), (-1.4, 0.152, 0.2), (1.4, 0.152, 0.2))],
                 "Signs", (0, 1, 0), row=row)
        for x in (-1.1, 1.1):
            m.tube([(x, 0.02, 0.33), (x, 0.4, 0.36), (x, 0.4, 0.25)], 0.012, "PaintedMetal", DARK)
            m.cyl((x, 0.4, 0.25), 0.05, 0.05, "LampFront", segments=8, bevel=0.015)
    return draw


def pole(m):
    m.b.lathe(m.at((0, 0, 0)), [(0, 0.16), (7.4, 0.095), (7.45, 0.001)], "Plaster", 0x9C968B, "z", 12)
    for z, width in ((7.05, 1.3), (6.6, 1.0)):
        m.box((0, 0, z), (width, 0.09, 0.09), "PaintedMetal", 0x5B5F65)
        for x in (-width / 2 + 0.08, -width / 5, width / 5, width / 2 - 0.08):
            m.cyl((x, 0, z + 0.11), 0.035, 0.13, "Matte", 0x7B4A2B, segments=8, bevel=0.012)
    m.box((0, 0.24, 4.6), (0.42, 0.3, 0.55), "PaintedMetal", 0x7E868D, bevel=0.03)
    for i in range(3):
        m.tube([(0, 0.2, 4.9 + i * 0.04), (0.3 - i * 0.2, 0.3, 5.5), (0.2 - i * 0.2, 0.05, 6.6)], 0.009)
    m.tube([(0, 0.17, 5.6), (0, 0.9, 5.95), (0, 1.3, 5.9)], 0.028, "PaintedMetal", 0x5B5F65, 6)
    m.box((0, 1.38, 5.86), (0.16, 0.34, 0.09), "PaintedMetal", 0x5B5F65, bevel=0.03)
    m.box((0, 1.4, 5.81), (0.11, 0.24, 0.02), "LampFront")


def road(m):
    """10 m of carriageway, 8.4 m wide, with a worn dashed centre line."""
    half = 4.2
    xs = [-half, -3.4, -2.0, -0.6, 0.6, 2.0, 3.4, half]
    rows = [[Vector(m.at((x, -5 + i, 0.006))) for x in xs] for i in range(11)]
    m.b.panel(rows, "Asphalt", (0, 0, 1))
    for y in (-3.5, 1.5):
        m.b.quad([m.at(p) for p in ((-0.07, y, 0.009), (0.07, y, 0.009), (0.07, y + 2.4, 0.009), (-0.07, y + 2.4, 0.009))],
                 "Matte", (0, 0, 1), tint=0xC9C6BA)
    for x in (-3.8, 3.8):
        m.b.quad([m.at(p) for p in ((x - 0.05, -5, 0.009), (x + 0.05, -5, 0.009), (x + 0.05, 5, 0.009),
                                    (x - 0.05, 5, 0.009))], "Matte", (0, 0, 1), tint=0x9E9C92)


def footpath(m):
    """3 m of pavement, 2.7 m deep. The painted kerb is on the -Y edge, toward the road."""
    xs = [-1.5 + i * 0.5 for i in range(7)]
    rows = [[Vector(m.at((x, y, 0.035))) for x in xs] for y in (-1.2, -0.6, 0.0, 0.6, 1.0, 1.35)]
    m.b.panel(rows, "Paver", (0, 0, 1))
    for i in range(6):
        m.box((-1.25 + i * 0.5, -1.275, 0.055), (0.49, 0.16, 0.11), "PaintedMetal", 0x222222 if i % 2 else 0xE0B322,
              bevel=0.015, segments=1)
    for _ in range(14):  # grit along the kerb
        m.box((m.rng.uniform(-1.45, 1.45), -1.43 + m.rng.uniform(-0.04, 0.03), 0.014),
              (m.rng.uniform(0.03, 0.12), 0.04, 0.012), "Matte", m.rng.choice((0x7A6E5C, 0x9B8D72, 0x5C554A)))


MODULES = [
    ("BLD_Market_Shutter_A", shutter), ("BLD_Market_Shop_A", shop), ("BLD_Society_Gate_A", gate),
    ("BLD_Society_Window_A", plain_window), ("BLD_Society_Balcony_A", balcony), ("BLD_Market_Grill_A", grill),
    ("BLD_Society_Parapet_A", parapet), ("BLD_Society_Stairroom_A", stair_room), ("BLD_Market_Tank_A", water_tank),
    ("BLD_Market_Unit_A", ac_unit), ("BLD_Market_Pipe_A", pipe), ("BLD_Market_Dish_A", dish),
    ("BLD_Market_Wiring_A", wiring), ("BLD_Market_Poster_A", poster), ("BLD_Sign_Chai_A", sign(1)),
    ("BLD_Sign_Medical_A", sign(2)), ("BLD_Sign_Mobile_A", sign(3)), ("BLD_Sign_Store_A", sign(4)),
    ("BLD_Sign_Tyre_A", sign(5)), ("BLD_Sign_Misal_A", sign(8)), ("BLD_Sign_Laundry_A", sign(9)),
    ("BLD_Sign_Hardware_A", sign(10)), ("BLD_Sign_Xerox_A", sign(11)), ("BLD_Sign_Salon_A", sign(12)),
    ("BLD_Sign_Sweets_A", sign(13)), ("BLD_Street_Board_A", board),
    ("BLD_Street_Pole_A", pole), ("BLD_Street_Road_A", road),
    ("BLD_Street_Footpath_A", footpath),
]
FLAT = {"BLD_Street_Road_A", "BLD_Street_Footpath_A"}
DIRTY = {"BLD_Market_Shutter_A", "BLD_Market_Shop_A", "BLD_Society_Gate_A", "BLD_Street_Pole_A"}


def build(_spec):
    for index, (name, draw) in enumerate(MODULES):
        for level in range(3):
            # A rack well above the ground plane, so ambient occlusion sees only the module itself.
            m = Module((index % COLUMNS) * SPACING * 3, (index // COLUMNS) * 9.0 + 20 + level * 90, level)
            draw(m)
            if not m.b.faces:  # nothing big enough to show this far away
                continue
            obj = m.done(name if level == 0 else f"{name}_LOD{level}")
            lib.bake([obj], [obj], ground=False, strength=(0.6, 0.3, 0.15)[level], grime=0.1, reach=0.35, rays=14)
            if name in DIRTY:  # splashed with road dirt near the bottom
                colours = obj.data.color_attributes["Col"]
                for loop in obj.data.loops:
                    z = obj.data.vertices[loop.vertex_index].co.z
                    if z < 0.9:
                        k = 0.62 + 0.38 * max(0.0, z / 0.9)
                        r, g, b, a = colours.data[loop.index].color
                        colours.data[loop.index].color = (r * k, g * k * 0.95, b * k * 0.88, a)
            # Back on a tidy rack for the viewer: rows upward, far versions behind.
            obj.location = ((index % COLUMNS) * 4.0, -level * 6.0, (4 - index // COLUMNS) * 4.0)
