"""Old family hatchback. Original design: no real model, badge or logo. Sizes match the vehicle JSON.
Right-hand drive. Nose +Y."""
import math

from mathutils import Vector

import lib

NAME = "VEH_Hatchback"
PAINT, TRIM, BLACK, SILVER = 0xB3261E, 0x1B1D21, 0x0D0E10, 0xD5D8DD
FABRIC, DASH = 0x6E675C, 0x2B2D31
# Cabin, seen from the side: (y, z) of the glass corners. Heights at y=0.8 and -1.52 follow the belt line.
A_BASE, A_TOP, D_TOP, D_BASE = 0.80, 0.36, -1.30, -1.53
ROOF_Z = 1.385


def interp(table, y):
    if y <= table[0][0]:
        return table[0][1]
    for (a, va), (b, vb) in zip(table, table[1:]):
        if y <= b:
            return va + (vb - va) * (y - a) / (b - a)
    return table[-1][1]


class Shape:
    def __init__(self, spec):
        wheels, body = spec["wheels"], spec["body"]
        self.half_track, self.half_base, self.radius = wheels["track"] / 2, wheels["wheelbase"] / 2, wheels["radius"]
        self.end, self.half_width, self.sill = body["length"] / 2, body["width"] / 2, body["clearance"]
        self.body = body
        self.arch = self.radius + 0.065
        w, end, sill = self.half_width, self.end, self.sill
        # (y, value) down the car, tail to nose. Smoothed between points.
        self.belt = [(-end, 0.80), (-end + 0.1, 0.86), (-1.45, 0.89), (-0.6, 0.865), (0.4, 0.84), (0.8, 0.815),
                     (1.15, 0.765), (1.5, 0.69), (end - 0.06, 0.615), (end, 0.57)]
        self.width = [(-end, w - 0.13), (-end + 0.08, w - 0.06), (-1.45, w - 0.008), (1.1, w - 0.008),
                      (1.45, w - 0.035), (end - 0.08, w - 0.08), (end, w - 0.13)]
        self.base = [(-end, sill + 0.19), (-1.55, sill + 0.03), (-1.4, sill), (1.4, sill), (1.6, sill + 0.05),
                     (end, sill + 0.17)]

    def lift(self, y):
        """Lower edge of the side panel: the sill, or the wheel arch above it."""
        value = interp(self.base, y)
        for axle in (-self.half_base, self.half_base):
            if abs(y - axle) < self.arch:
                value = max(value, self.radius + math.sqrt(self.arch ** 2 - (y - axle) ** 2))
        return value

    def side_x(self, y, z):
        """Outer surface of the body at a height between the rocker and the shoulder."""
        return interp(self.width, y) - (0.02 if z > interp(self.belt, y) - 0.09 else 0.0)

    def section(self, y, open_top):
        w, top, bottom, lift = interp(self.width, y), interp(self.belt, y), interp(self.base, y), self.lift(y)
        shoulder = top - 0.065
        low = min(max(lift + 0.045, 0.45), shoulder - 0.035)
        mid = min(max(0.64, low + 0.015), shoulder - 0.015)
        inner = min(0.55, w - 0.2)
        right = [(inner - 0.03, bottom), (inner, max(bottom + 0.015, lift - 0.01)), (w - 0.07, lift),
                 (w - 0.012, lift + 0.02), (w, low), (w + 0.004, mid), (w - 0.022, shoulder), (w - 0.06, top - 0.012)]
        if open_top:  # the cabin: over the sill and down to the floor
            right += [(w - 0.12, top), (w - 0.15, top - 0.04), (w - 0.16, 0.36), (0.0, 0.36)]
        else:
            right += [(w - 0.16, top + 0.008), (w * 0.55, top + 0.028), (w * 0.27, top + 0.036), (0.0, top + 0.04)]
        left = [(-x, z) for x, z in right[-2::-1]]
        return [Vector((x, y, z)) for x, z in right + left]

    def stations(self, step, detail):
        ys = {-self.end, self.end, -1.42, -1.38, 0.76, 0.80}
        ys |= {-self.end + i * step for i in range(int(self.body["length"] / step) + 1)}
        ys |= {-self.end + 0.03, -self.end + 0.09, self.end - 0.03, self.end - 0.09}
        if detail:
            ys |= {axle + self.arch * math.cos(a / 12 * math.pi) for axle in (-self.half_base, self.half_base)
                   for a in range(13)}
        out = []
        for y in sorted(ys):
            if not out or y - out[-1] > 0.028 or y in (-1.38, 0.80):
                out.append(min(y, self.end))
        return out

    def shell(self, b, step, detail, tub):
        ys = self.stations(step, detail)
        rings = [self.section(y, tub and -1.39 < y < 0.77) for y in ys]
        count = len(rings[0])

        def pick(i, j):
            open_top = tub and -1.39 < (ys[i] + ys[i + 1]) / 2 < 0.77
            side = min(j, count - 2 - j)  # mirrored strip number
            if j == count - 1 or side < 3:
                return ("Matte", BLACK)  # underbody and wheel wells
            if open_top and side >= 8:
                return ("Matte", DASH)  # inside of the doors and floor
            return ("Paint", PAINT)

        b.loft(rings, "Paint", PAINT, caps=True, pick=pick)

    def arches(self, b, steps):
        for axle in (-self.half_base, self.half_base):
            for side in (-1, 1):
                rings = []
                for i in range(steps + 1):
                    a = math.pi * (0.015 + 0.97 * i / steps)
                    y = axle + math.cos(a) * self.arch
                    w = interp(self.width, y)
                    ring = []
                    for radius, x in ((self.arch - 0.012, w - 0.03), (self.arch - 0.008, w + 0.02),
                                      (self.arch + 0.035, w + 0.018), (self.arch + 0.052, w - 0.02)):
                        z = max(self.radius + math.sin(a) * radius, interp(self.base, y) - 0.01)
                        ring.append(Vector((side * x, axle + math.cos(a) * radius, z)))
                    rings.append(ring)
                b.loft(rings, "Matte", TRIM)

    # ---- cabin -------------------------------------------------------------------------------------------

    def corners(self):
        """Half width and height at the four glass corners."""
        w = self.half_width
        return {"a": (w - 0.125, A_BASE, interp(self.belt, A_BASE) + 0.01), "at": (w - 0.21, A_TOP, ROOF_Z - 0.035),
                "dt": (w - 0.2, D_TOP, ROOF_Z - 0.045), "d": (w - 0.14, D_BASE, interp(self.belt, D_BASE) + 0.01)}

    def rail(self, y):
        """Top of the side glass at position y: (half width, height)."""
        c = self.corners()
        table_x = [(c["d"][1], c["d"][0]), (c["dt"][1], c["dt"][0]), (-0.4, self.half_width - 0.195),
                   (c["at"][1], c["at"][0]), (c["a"][1], c["a"][0])]
        table_z = [(c["d"][1], c["d"][2]), (c["dt"][1], c["dt"][2]), (-0.4, ROOF_Z - 0.025), (c["at"][1], c["at"][2]),
                   (c["a"][1], c["a"][2])]
        return interp(table_x, y), interp(table_z, y)

    def waist(self, y):
        """Bottom of the side glass at position y: (half width, height)."""
        c = self.corners()
        table = [(c["d"][1], c["d"][0]), (-1.1, self.half_width - 0.115), (0.4, self.half_width - 0.11),
                 (c["a"][1], c["a"][0])]
        return interp(table, y), interp(self.belt, y) + 0.008

    def roof(self, b, steps):
        rings = []
        for i in range(steps + 1):
            y = D_TOP - 0.03 + (A_TOP - D_TOP + 0.07) * i / steps
            hw, z = self.rail(min(max(y, D_TOP), A_TOP))
            crown = z + 0.02
            top = [(hw + 0.012, z), (hw - 0.03, z + 0.035), (hw * 0.6, crown + 0.03), (0, crown + 0.042)]
            ring = top + [(-x, h) for x, h in top[-2::-1]]
            ring += [(-hw + 0.03, z - 0.012), (0, crown - 0.01), (hw - 0.03, z - 0.012)]
            rings.append([Vector((x, y, h)) for x, h in ring])
        b.loft(rings, "Paint", PAINT)

    def glass(self, b, segments):
        c = self.corners()

        def screen(low, high, bulge, outward):
            rows = []
            for k in range(4):
                t = k / 3
                hw, y, z = (low[i] + (high[i] - low[i]) * t for i in range(3))
                rows.append([Vector((hw * u, y + bulge * (1 - u * u), z + 0.012 * (1 - u * u)))
                             for u in (i / segments * 2 - 1 for i in range(segments + 1))])
            b.panel(rows, "Glass", outward)

        screen(c["a"], c["at"], 0.05, (0, 1, 1))
        screen(c["d"], c["dt"], -0.035, (0, -1, 0.6))
        ys = [D_BASE, D_TOP, -1.0, -0.6, -0.2, 0.1, A_TOP, A_BASE]
        for side in (-1, 1):
            rows = [[Vector((side * (self.waist(y)[0] - 0.008), y, self.waist(y)[1])) for y in ys],
                    [Vector((side * (self.rail(y)[0] - 0.008), y, self.rail(y)[1])) for y in ys]]
            b.panel(rows, "Glass", (side, 0, 0.15))

    def frame(self, b, segments):
        """Pillars, window frames and black seals."""
        for side in (-1, 1):
            def low(y, out=0.0):
                return (side * (self.waist(y)[0] + out), y, self.waist(y)[1])

            def high(y, out=0.0):
                return (side * (self.rail(y)[0] + out), y, self.rail(y)[1])

            for y0, y1, radius in ((A_BASE, A_TOP, 0.032), (D_BASE, D_TOP, 0.042)):
                b.tube([low(y0), high(y1)], radius, "Paint", PAINT, segments)
            b.tube([low(-0.22), high(-0.22)], 0.03, "Matte", BLACK, segments)
            b.tube([low(-0.99), high(-0.99)], 0.033, "Paint", PAINT, segments)
            b.tube([high(y, 0.004) for y in (D_TOP, -0.99, -0.4, 0.0, A_TOP)], 0.02, "Paint", PAINT, segments)
            b.tube([low(y, 0.006) for y in (D_BASE, -1.0, -0.22, 0.4, A_BASE)], 0.014, "Matte", BLACK, segments)

    # ---- interior ----------------------------------------------------------------------------------------

    def interior(self, b):
        b.box((0, 0.66, 0.70), (1.34, 0.26, 0.17), "Matte", DASH, bevel=0.06, segments=3)
        b.box((0.36, 0.56, 0.80), (0.34, 0.1, 0.07), "Matte", BLACK, bevel=0.03)
        for x in (0.29, 0.43):
            b.cylinder((x, 0.505, 0.80), 0.035, 0.012, "Chrome", SILVER, "y", 14)
        wheel = [(0.36 + math.cos(a) * 0.17, 0.42 - math.sin(a) * 0.055, 0.79 + math.sin(a) * 0.16)
                 for a in (i / 20 * math.tau for i in range(20))]
        b.tube(wheel, 0.017, "Matte", BLACK, 6, loop=True)
        for end in ((0.21, 0.43, 0.77), (0.51, 0.43, 0.77), (0.36, 0.45, 0.65)):
            b.tube([(0.36, 0.47, 0.76), end], 0.013, "Matte", BLACK)
        for x in (-0.34, 0.34):
            b.box((x, -0.02, 0.50), (0.46, 0.46, 0.13), "Matte", FABRIC, bevel=0.055, segments=3)
            b.box((x, -0.28, 0.76), (0.46, 0.13, 0.52), "Matte", FABRIC, turn=(0.14, 0, 0), bevel=0.055, segments=3)
            b.box((x, -0.33, 1.11), (0.23, 0.09, 0.15), "Matte", FABRIC, bevel=0.04, segments=3)
            b.tube([(x - 0.06, -0.32, 0.98), (x - 0.06, -0.33, 1.08)], 0.008, "Chrome", SILVER)
            b.tube([(x + 0.06, -0.32, 0.98), (x + 0.06, -0.33, 1.08)], 0.008, "Chrome", SILVER)
        b.box((0, -0.84, 0.51), (1.22, 0.42, 0.14), "Matte", FABRIC, bevel=0.055, segments=3)
        b.box((0, -1.10, 0.75), (1.22, 0.13, 0.46), "Matte", FABRIC, turn=(0.2, 0, 0), bevel=0.055, segments=3)
        for x in (-0.4, 0.4):
            b.box((x, -1.19, 1.03), (0.2, 0.08, 0.11), "Matte", FABRIC, bevel=0.035)
        b.box((0, -1.34, 0.84), (1.3, 0.2, 0.03), "Matte", DASH, bevel=0.01)
        b.box((0, 0.25, 0.44), (0.2, 0.7, 0.14), "Matte", DASH, bevel=0.04)
        b.tube([(0, 0.28, 0.5), (0, 0.24, 0.66)], 0.015, "Chrome", SILVER)
        b.box((0, 0.24, 0.68), (0.05, 0.05, 0.05), "Matte", BLACK, bevel=0.022)
        b.box((0, 0.35, 1.29), (0.2, 0.025, 0.065), "Chrome", 0x8A8F96, bevel=0.012)  # rear-view mirror

    # ---- outside details ---------------------------------------------------------------------------------

    def mirrors(self, b):
        for side in (-1, 1):
            x = self.half_width
            b.box((side * (x - 0.1), 0.70, 0.865), (0.11, 0.12, 0.06), "Matte", TRIM, bevel=0.02)  # foot on the door
            b.tube([(side * (x - 0.09), 0.70, 0.875), (side * (x + 0.02), 0.685, 0.905), (side * (x + 0.07), 0.675, 0.93)],
                   0.022, "Matte", TRIM, 8)
            b.box((side * (x + 0.125), 0.675, 0.955), (0.17, 0.095, 0.115), "Paint", PAINT, bevel=0.04, segments=3)
            b.box((side * (x + 0.125), 0.622, 0.955), (0.14, 0.012, 0.09), "Chrome", 0xB8C4CF, bevel=0.005)

    def front(self, b):
        end = self.end
        for side in (-1, 1):
            x = side * 0.44
            b.box((x, end - 0.035, 0.535), (0.31, 0.06, 0.135), "Matte", BLACK, bevel=0.035, segments=3)
            b.box((x, end - 0.012, 0.535), (0.275, 0.03, 0.105), "Chrome", SILVER, bevel=0.025)
            for dx, r in ((side * 0.055, 0.043), (side * -0.06, 0.033)):
                b.lathe((x + dx, end + 0.004, 0.535), [(0, r), (0.012, r * 0.82), (0.021, r * 0.45), (0.024, 0.001)],
                        "LampFront", 0xFFFFFF, "y", 16)
                b.lathe((x + dx, end + 0.004, 0.535), [(-0.004, r + 0.012), (0.008, r + 0.008), (0.006, r - 0.002)],
                        "Chrome", SILVER, "y", 16, closed=True)
            b.box((x + side * 0.158, end - 0.045, 0.53), (0.05, 0.05, 0.09), "LampRear", 0xFF9A20, bevel=0.018)
        b.box((0, end - 0.03, 0.535), (0.46, 0.04, 0.115), "Matte", BLACK, bevel=0.02)
        for i in range(3):
            b.box((0, end - 0.006, 0.503 + i * 0.032), (0.43, 0.012, 0.01), "Chrome", SILVER, bevel=0.004)
        for x in (-0.42, 0.28):  # wipers, parked at the foot of the screen
            b.tube([(x, A_BASE + 0.085, 0.838), (x + 0.36, A_BASE + 0.03, 0.868)], 0.008, "Matte", BLACK)
            b.tube([(x + 0.02, A_BASE + 0.09, 0.846), (x + 0.3, A_BASE + 0.045, 0.874)], 0.011, "Matte", BLACK)

    def rear(self, b):
        end = self.end
        for side in (-1, 1):
            x = side * 0.535
            b.box((x, -end + 0.012, 0.70), (0.17, 0.05, 0.27), "Matte", BLACK, bevel=0.03)
            b.box((x, -end - 0.004, 0.745), (0.14, 0.035, 0.15), "LampRear", 0xA30F12, bevel=0.022, segments=3)
            b.box((x, -end - 0.002, 0.635), (0.14, 0.03, 0.055), "LampRear", 0xFFB02E, bevel=0.012)
            b.box((x, -end - 0.002, 0.585), (0.14, 0.03, 0.035), "Chrome", SILVER, bevel=0.01)
        b.box((0, -end - 0.004, 0.66), (0.56, 0.02, 0.165), "Matte", TRIM, bevel=0.012)
        self.plate(b, -end - 0.017, 0.66, -1)
        b.box((0, -end - 0.012, 0.775), (0.62, 0.03, 0.028), "Chrome", SILVER, bevel=0.01)
        b.cylinder((-0.36, -end + 0.08, 0.24), 0.04, 0.22, "Chrome", 0x9EA3A8, "y", 14)
        b.cylinder((-0.36, -end - 0.028, 0.24), 0.028, 0.02, "Matte", BLACK, "y", 14)
        b.tube([(0.02, -1.55, 0.93), (0.32, -1.53, 0.955)], 0.01, "Matte", BLACK)  # rear wiper
        b.box((0, D_TOP - 0.07, ROOF_Z - 0.02), (0.5, 0.1, 0.035), "Paint", PAINT, bevel=0.014)  # spoiler lip
        b.box((0, D_TOP - 0.121, ROOF_Z - 0.02), (0.18, 0.008, 0.02), "LampRear", 0xC01015, bevel=0.003)

    def plate(self, b, y, z, facing):
        half, high = 0.25, 0.0625
        xs = (half, -half) if facing > 0 else (-half, half)
        b.quad([(xs[0], y, z - high), (xs[1], y, z - high), (xs[1], y, z + high), (xs[0], y, z + high)], "Plate",
               (0, facing, 0), row=0, rows=4)

    def flanks(self, b):
        for side in (-1, 1):
            for y in (-0.93, -0.22, 0.68):  # door shut lines
                zs = (self.lift(y) + 0.05, 0.45, 0.64, interp(self.belt, y) - 0.08, interp(self.belt, y) - 0.012)
                path = []
                for z in sorted(zs):
                    x = self.side_x(y, z) - (0.035 if z > interp(self.belt, y) - 0.04 else 0)
                    path.append((side * (x + 0.003), y, z))
                b.tube(path, 0.0055, "Matte", BLACK, 5)
            for y in (-0.78, -0.07):
                b.box((side * (self.side_x(y, 0.76) + 0.008), y, 0.755), (0.028, 0.14, 0.035), "Chrome", SILVER,
                      bevel=0.012)
            b.cylinder((side * (self.half_width - 0.008), -1.3, 0.73) if side < 0 else
                       (side * (self.half_width - 0.012), -1.3, 0.73), 0.062, 0.018, "Matte", TRIM, "x", 16, 0.006)

    def bumper(self, zone, stage):
        sign = 1 if zone == "Front" else -1
        b = lib.Builder()
        half = interp(self.width, sign * self.end) + 0.075
        samples = 14
        rings = []
        for i in range(samples + 1):
            u = i / samples * 2 - 1
            x = u * half
            dent = stage * 0.06 * math.exp(-((u - 0.35 * sign) / 0.28) ** 2)
            droop = stage * 0.028 * max(0.0, u * sign)
            y = sign * (self.end + 0.035 - 0.16 * abs(u) ** 5 - dent)
            z = 0.355 - droop
            profile = [(-0.09, -0.085), (0.005, -0.09), (0.035, -0.055), (0.04, 0.0), (0.035, 0.06), (0.005, 0.09),
                       (-0.09, 0.085)]
            rings.append([Vector((x, y + sign * dy, z + dz)) for dy, dz in profile])
        b.loft(rings, "Matte", TRIM)
        b.tube([(r[3].x, r[3].y + sign * 0.002, r[3].z + 0.022) for r in rings[1:-1]], 0.009, "Chrome", SILVER, 5)
        if zone == "Front":
            dent = stage * 0.04
            b.box((0, self.end + 0.066 - dent, 0.35 - stage * 0.012), (0.54, 0.02, 0.14), "Matte", BLACK, bevel=0.008)
            self.plate(b, self.end + 0.078 - dent, 0.35 - stage * 0.012, 1)
            for x in (-0.48, 0.48):
                b.cylinder((x, self.end + 0.03 - stage * 0.05 * (x * sign > 0), 0.33), 0.04, 0.03, "LampFront", 0xFFFFFF,
                           "y", 14, 0.01)
        return b.object(f"{NAME}_{zone}_D{stage}")

    def side_guard(self, zone, stage):
        side = -1 if zone == "Left" else 1
        b = lib.Builder()
        for k, y in enumerate((-0.57, 0.23)):
            x = side * (self.half_width + 0.004 - stage * 0.012)
            b.box((x, y, 0.56 - stage * 0.022 * k), (0.035, 0.66, 0.07), "Matte", TRIM, turn=(stage * 0.08 * (1 - 2 * k), 0, 0),
                  bevel=0.014)
        return b.object(f"{NAME}_{zone}_D{stage}")

    # ---- wheels ------------------------------------------------------------------------------------------

    def wheel(self, name, x, y, segments, spokes, lean=False):
        r, out = self.radius, math.copysign(1, x)
        b = lib.Builder(lean)
        rim = r * 0.66
        tyre = [(-0.078, rim), (-0.098, rim + 0.025), (-0.1, r - 0.045), (-0.084, r - 0.012), (-0.062, r),
                (-0.042, r), (-0.037, r - 0.012), (-0.03, r), (-0.006, r), (0.0, r - 0.012), (0.006, r), (0.03, r),
                (0.037, r - 0.012), (0.042, r), (0.062, r), (0.084, r - 0.012), (0.1, r - 0.045), (0.098, rim + 0.025),
                (0.078, rim)]
        b.lathe((x, y, r), tyre, "Matte", 0x141517, "x", segments, closed=True)
        lip = [(out * o, radius) for o, radius in ((0.055, rim + 0.004), (0.094, rim + 0.006), (0.098, rim - 0.006),
                                                  (0.08, rim - 0.022), (0.02, rim - 0.022))]
        b.lathe((x, y, r), lip, "Chrome", SILVER, "x", segments, closed=True)
        b.cylinder((x + out * 0.02, y, r), rim - 0.018, 0.02, "Matte", 0x26282C, "x", segments)
        b.cylinder((x + out * 0.045, y, r), rim * 0.56, 0.012, "Chrome", 0x7C8086, "x", segments)  # brake disc
        for k in range(spokes):
            a = k / spokes * math.tau
            for offset in (-0.17, 0.17):
                mid = rim * 0.55
                b.box((x + out * 0.072, y + math.cos(a + offset * 0.6) * mid, r + math.sin(a + offset * 0.6) * mid),
                      (0.022, rim * 0.82, 0.02), "Chrome", SILVER, turn=(a + offset * 0.25, 0, 0), bevel=0.007)
        b.lathe((x + out * 0.085, y, r), [(out * -0.02, rim * 0.3), (out * 0.004, rim * 0.27), (out * 0.014, rim * 0.16),
                                          (out * 0.018, 0.001)], "Chrome", SILVER, "x", segments)
        for k in range(4):
            a = k / 4 * math.tau + 0.3
            b.cylinder((x + out * 0.096, y + math.cos(a) * rim * 0.2, r + math.sin(a) * rim * 0.2), 0.009, 0.016,
                       "Matte", 0x33363A, "x", 8)
        return b.object(name, (x, y, r))


def build(spec):
    s = Shape(spec)

    main = lib.Builder()
    s.shell(main, 0.085, True, True)
    s.arches(main, 18)
    s.roof(main, 10)
    s.glass(main, 10)
    s.frame(main, 8)
    s.interior(main)
    s.mirrors(main)
    s.front(main)
    s.rear(main)
    s.flanks(main)
    main.tube([(-0.45, -0.95, ROOF_Z + 0.04), (-0.45, -1.12, ROOF_Z + 0.26)], 0.006, "Matte", BLACK)  # aerial
    lod0 = [main.object(f"{NAME}_LOD0", smooth=42)]

    damage = [s.bumper(zone, stage) for zone in ("Front", "Rear") for stage in (0, 1, 2)]
    damage += [s.side_guard(zone, stage) for zone in ("Left", "Right") for stage in (0, 1, 2)]

    # The phone's full-detail car: the same parts with coarser rounding.
    light = lib.Builder(lean=True)
    s.shell(light, 0.14, True, True)
    s.arches(light, 10)
    s.roof(light, 6)
    s.glass(light, 6)
    s.frame(light, 4)
    s.interior(light)
    s.mirrors(light)
    s.front(light)
    s.rear(light)
    s.flanks(light)
    lod0m = light.object(f"{NAME}_LOD0M", smooth=42)

    mid = lib.Builder()
    s.shell(mid, 0.2, True, False)
    s.arches(mid, 8)
    s.roof(mid, 4)
    s.glass(mid, 4)
    s.frame(mid, 4)
    for x in (-1, 1):
        mid.box((x * 0.44, s.end - 0.02, 0.535), (0.3, 0.05, 0.12), "Chrome", SILVER)
        mid.box((x * 0.535, -s.end, 0.72), (0.14, 0.04, 0.2), "LampRear", 0xA30F12)
        mid.box((x * (s.half_width + 0.11), 0.675, 0.95), (0.17, 0.09, 0.11), "Paint", PAINT)
    mid.box((0, s.end - 0.02, 0.355), (1.45, 0.14, 0.17), "Matte", TRIM)
    mid.box((0, -s.end + 0.02, 0.355), (1.5, 0.14, 0.17), "Matte", TRIM)
    lod1 = mid.object(f"{NAME}_LOD1", smooth=42)

    far = lib.Builder()
    s.shell(far, 0.55, False, False)
    s.roof(far, 2)
    s.glass(far, 2)
    for side in (-1, 1):
        far.tube([(side * (s.half_width - 0.125), A_BASE, 0.83), (side * (s.half_width - 0.21), A_TOP, ROOF_Z - 0.03)],
                 0.035, "Paint", PAINT, 3)
        far.tube([(side * (s.half_width - 0.14), D_BASE, 0.9), (side * (s.half_width - 0.2), D_TOP, ROOF_Z - 0.04)],
                 0.055, "Paint", PAINT, 3)
    lod2 = far.object(f"{NAME}_LOD2", smooth=42)

    wheels = []
    for axle, y in (("F", s.half_base), ("R", -s.half_base)):
        for side, x in (("L", -s.half_track), ("R", s.half_track)):
            wheels.append(s.wheel(f"{NAME}_Wheel{axle}{side}", x, y, 32, 5))
    light_wheels = [s.wheel(f"{NAME}_Wheel{axle}{side}M", x, y, 14, 5, lean=True)
                    for axle, y in (("F", s.half_base), ("R", -s.half_base))
                    for side, x in (("L", -s.half_track), ("R", s.half_track))]

    visible = lod0 + [o for o in damage if o.name.endswith("_D0")] + wheels
    lib.bake(visible, visible, dirt=0.3, grime=0.05)
    lib.bake([o for o in damage if not o.name.endswith("_D0")], lod0, dirt=0.3, grime=0.12)
    lib.bake([lod0m, *light_wheels], [lod0m, *light_wheels], dirt=0.3, grime=0.05)
    lib.bake([lod1], [lod1], dirt=0.25)
    lib.bake([lod2], [lod2], dirt=0.2)

    body = s.body
    lib.collision_box("COL_Hatchback_Body", (0, 0, s.sill + body["height"] / 2),
                      (body["width"], body["length"], body["height"]))
    lib.empty("SOCKET_Exhaust", (-0.36, -s.end, 0.24))
    lib.empty("SOCKET_HeadlightL", (-0.44, s.end, 0.535))
    lib.empty("SOCKET_HeadlightR", (0.44, s.end, 0.535))
    lib.empty("SOCKET_Driver", (0.34, -0.15, 0.75))
    lib.empty("SOCKET_Camera", (0, 0.45, 1.25))
