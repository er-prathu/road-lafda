"""Small geometry helpers. Points are game-space (x, z) tuples in metres."""

import math

from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union

Point = tuple[float, float]


def length(points: list[Point]) -> float:
    return sum(math.dist(a, b) for a, b in zip(points, points[1:]))


def _clip_segment(a: Point, b: Point, half: float) -> tuple[float, float] | None:
    """Liang-Barsky: the part of a-b inside the square, as fractions of its length."""
    t0, t1 = 0.0, 1.0
    for axis in (0, 1):
        delta = b[axis] - a[axis]
        for sign in (-1, 1):
            p, q = sign * delta, half - sign * a[axis]
            if p == 0:
                if q < 0:
                    return None
            elif p < 0:
                t0 = max(t0, q / p)
            else:
                t1 = min(t1, q / p)
    return (t0, t1) if t0 < t1 else None


def clip_line(points: list[Point], half: float) -> list[tuple[list[Point], bool, bool]]:
    """Clip to the square, keeping direction.

    Returns (points, start_was_cut, end_was_cut) for each remaining piece.
    """
    pieces: list[tuple[list[Point], bool, bool]] = []
    current: list[Point] = []
    start_cut = False
    for a, b in zip(points, points[1:]):
        span = _clip_segment(a, b, half)
        if span is None:
            if current:
                pieces.append((current, start_cut, True))
                current = []
            continue
        t0, t1 = span
        at = lambda t: (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        if t0 > 0 and current:
            pieces.append((current, start_cut, True))
            current = []
        if not current:
            start_cut = t0 > 0 or a != points[0]
            current = [at(t0) if t0 > 0 else a]
        current.append(at(t1) if t1 < 1 else b)
        if t1 < 1:
            pieces.append((current, start_cut, True))
            current = []
    if current:
        pieces.append((current, start_cut, False))
    return pieces


def length_inside(points: list[Point], half: float) -> float:
    return sum(length(piece) for piece, _, _ in clip_line(points, half))


def polygons_from_lines(lines: list[list[Point]]) -> list[Polygon]:
    usable = [LineString(line) for line in lines if len(line) > 1]
    return list(polygonize(unary_union(usable))) if usable else []


def relation_polygons(outers: list[list[Point]], inners: list[list[Point]]) -> list[Polygon]:
    """Assemble a multipolygon whose rings may be split across several ways."""
    holes = unary_union(polygons_from_lines(inners))
    shape = unary_union(polygons_from_lines(outers)).difference(holes)
    return flatten(shape)


def flatten(shape) -> list[Polygon]:
    if shape.is_empty:
        return []
    if shape.geom_type == "Polygon":
        return [shape]
    return [g for g in getattr(shape, "geoms", []) if g.geom_type == "Polygon"]


def square(half: float) -> Polygon:
    return box(-half, -half, half, half)
