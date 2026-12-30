"""One walking person for the street prototype: a single material, so any number is one draw call, and
eight walk poses stored as morph targets. Faces +Y."""
import math

from mathutils import Matrix, Vector

import lib

SKIN, HAIR, SHIRT, TROUSER, SHOE, BAG = 0x9C6B4A, 0x14100D, 0x2F7E86, 0x39404E, 0x1A1614, 0x8A5A2B
FRAMES = 8


class Posed(lib.Builder):
    """A builder whose newly added parts can be swung about a joint."""

    def swing(self, start, pivot, angle):
        turn = Matrix.Rotation(angle, 3, "X")
        pivot = Vector(pivot)
        for i in range(start, len(self.verts)):
            self.verts[i] = turn @ (self.verts[i] - pivot) + pivot


def figure(phase, level):
    """`phase` is None for standing still."""
    b = Posed(lean=True)
    seg = (10, 6, 4)[level]
    walk = phase is not None
    stride = math.sin(phase) if walk else 0.0
    bob = 0.025 * abs(math.cos(phase)) if walk else 0.0
    hip, shoulder = 0.9 + bob, 1.42 + bob

    for side, sign in ((-1, 1), (1, -1)):  # legs
        x = side * 0.1
        start = len(b.verts)
        b.lathe((x, 0, 0), [(0.1, 0.045), (0.48 + bob, 0.062)], "Matte", TROUSER, "z", seg)
        b.box((x, 0.045, 0.055), (0.1, 0.24, 0.09), "Matte", SHOE)
        knee = max(0.0, math.sin(phase * 1 + (math.pi / 2 if sign > 0 else -math.pi / 2))) if walk else 0.0
        b.swing(start, (x, 0, 0.48 + bob), -0.9 * knee)
        b.lathe((x, 0, 0), [(0.46 + bob, 0.062), (hip + 0.02, 0.085)], "Matte", TROUSER, "z", seg)
        b.swing(start, (x, 0, hip), 0.45 * stride * sign)
    b.lathe((0, 0, 0), [(hip - 0.04, 0.001), (hip - 0.02, 0.16), (hip + 0.14, 0.15), (shoulder - 0.14, 0.185),
                        (shoulder, 0.17), (shoulder + 0.07, 0.07), (shoulder + 0.08, 0.001)], "Matte", SHIRT, "z", seg + 2)
    for side, sign in ((-1, -1), (1, 1)):  # arms, opposite to the legs
        x = side * 0.22
        start = len(b.verts)
        b.lathe((x, 0, 0), [(shoulder - 0.56, 0.03), (shoulder - 0.3, 0.037)], "Matte", SKIN, "z", seg)
        b.box((x, 0.005, shoulder - 0.6), (0.055, 0.07, 0.09), "Matte", SKIN)
        b.swing(start, (x, 0, shoulder - 0.3), 0.35 + 0.25 * stride * sign if walk else 0.08)
        b.lathe((x, 0, 0), [(shoulder - 0.31, 0.043), (shoulder, 0.056), (shoulder + 0.03, 0.02)], "Matte", SHIRT,
                "z", seg)
        b.swing(start, (x, 0, shoulder - 0.03), 0.4 * stride * sign)
    head = shoulder + 0.2
    b.lathe((0, 0, 0), [(shoulder + 0.05, 0.05), (head - 0.08, 0.05)], "Matte", SKIN, "z", seg)
    b.lathe((0, 0.005, 0), [(head - 0.1, 0.001), (head - 0.07, 0.07), (head, 0.105), (head + 0.07, 0.092),
                            (head + 0.11, 0.001)], "Matte", SKIN, "z", seg + 2)
    b.lathe((0, -0.012, 0), [(head + 0.015, 0.112), (head + 0.08, 0.1), (head + 0.125, 0.001)], "Matte", HAIR, "z",
            seg + 2)
    if level < 2:
        b.box((0.27, -0.01, hip + 0.02), (0.09, 0.26, 0.24), "Matte", BAG, bevel=0.02)
        b.tube([(0.27, 0, hip + 0.13), (0.2, 0, shoulder + 0.05)], 0.012, "Matte", BAG, 4)
    return b


def build(_spec):
    for level in range(3):
        obj = figure(None, level).object(f"ENV_Person_A_LOD{level}", smooth=60)
        lib.bake([obj], [obj], ground=False, strength=0.5, reach=0.3, rays=12)
        if level < 2:  # the far level only glides
            obj.shape_key_add(name="Basis", from_mix=False)
            for k in range(FRAMES):
                key = obj.shape_key_add(name=f"walk{k}", from_mix=False)
                for i, co in enumerate(figure(k / FRAMES * math.tau, level).verts):
                    key.data[i].co = co
        obj.location = (level * 1.2, 0, 0)
