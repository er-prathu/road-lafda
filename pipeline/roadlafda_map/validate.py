"""Stage 10: measure the result, find data problems and decide pass or fail."""

import math
from collections import defaultdict

from pyproj import Geod
from shapely import STRtree
from shapely.geometry import LineString, Point

from . import rules
from .config import Region
from .geometry import length_inside
from .graph import Edge, Graph

MIN_REACHABLE = 0.90


def choose_start(graph: Graph) -> dict:
    """The nearest named public street to the station that can reach the main network."""
    origin = Point(0, 0)
    skip = {"service", "living_street"}
    candidates = [e for e in graph.edges if e.main and not e.private and e.level == 0
                  and "name" in e.tags and e.road_class not in skip and e.length > 10]
    if not candidates:
        raise SystemExit("No suitable starting road near the origin.")
    edge = min(candidates, key=lambda e: (LineString(e.points).distance(origin), e.id))
    line = LineString(edge.points)
    along = min(max(line.project(origin), 3.0), line.length - 3.0)
    a, b, p = line.interpolate(along - 1), line.interpolate(along + 1), line.interpolate(along)
    dx, dz = b.x - a.x, b.y - a.y
    size = math.hypot(dx, dz)
    dx, dz = dx / size, dz / size
    # India drives on the left. Left of (dx, dz) is (dz, -dx) when -z is north.
    offset = 0 if edge.oneway else edge.width / 4
    return {
        "x": round(p.x + dz * offset, 2), "z": round(p.y - dx * offset, 2),
        "headingDeg": round(math.degrees(math.atan2(dx, -dz)) % 360, 1),
        "edge": edge.id, "road": edge.tags["name"],
        "distanceToOriginM": round(line.distance(origin), 1),
    }


def _issue(region: Region, kind: str, text: str, x: float, z: float, ways: list[int]) -> dict:
    lat, lon = region.unproject([x], [z])
    return {"kind": kind, "text": text, "at": [round(x, 2), round(z, 2)],
            "lat": round(float(lat[0]), 6), "lon": round(float(lon[0]), 6), "ways": ways}


def find_issues(region: Region, graph: Graph, buildings) -> list[dict]:
    issues = []
    edges = graph.edges
    lines = [LineString(e.points) for e in edges]
    tree = STRtree(lines)

    for i, j in sorted(map(tuple, tree.query(lines, predicate="intersects").T.tolist())):
        a, b = edges[i], edges[j]
        if i >= j or a.level != b.level:
            continue
        shared = [Point(graph.nodes[n]) for n in {a.a, a.b} & {b.a, b.b}]
        crossing = lines[i].intersection(lines[j])
        for part in getattr(crossing, "geoms", [crossing]):
            p = part.representative_point()
            if all(p.distance(s) > 0.05 for s in shared):
                issues.append(_issue(region, "crossing", "Roads cross without a shared junction",
                                     p.x, p.y, sorted({a.way, b.way})))

    degree = graph.degree()
    for edge in edges:
        for node in {edge.a, edge.b}:
            if degree[node] != 1 or node in graph.boundary:
                continue
            p = Point(graph.nodes[node])
            for k in sorted(tree.query(p, predicate="dwithin", distance=4.0).tolist()):
                other = edges[k]
                if other is not edge and other.level == edge.level:
                    issues.append(_issue(region, "gap", f"Road ends {lines[k].distance(p):.1f} m from another road",
                                         p.x, p.y, sorted({edge.way, other.way})))
                    break

    building_tree = STRtree([shape for _, shape in buildings])
    seen = set()
    for i, edge in enumerate(edges):
        if edge.level != 0 or edge.tags.get("tunnel") or edge.tags.get("covered"):
            continue
        for k in sorted(building_tree.query(lines[i], predicate="intersects").tolist()):
            building, shape = buildings[k]
            if (edge.way, building) in seen:
                continue
            seen.add((edge.way, building))
            p = lines[i].intersection(shape).representative_point()
            issues.append(_issue(region, "building", "Road centre line passes through a building",
                                 p.x, p.y, [edge.way, building]))

    names = defaultdict(list)
    for edge in edges:
        if rules.suspicious_name(edge.tags.get("name", "xxx")):
            names[edge.way].append(edge)
    for way, parts in names.items():
        x, z = parts[0].points[len(parts[0].points) // 2]
        issues.append(_issue(region, "name", f"Suspicious road name: {parts[0].tags['name']!r}", x, z, [way]))
    return issues


def scale_error(region: Region, edges: list[Edge]) -> float:
    """Relative difference between map lengths and true lengths on the ellipsoid."""
    geod = Geod(ellps="WGS84")
    planar = true = 0.0
    for edge in edges:
        lat, lon = region.unproject([p[0] for p in edge.points], [p[1] for p in edge.points])
        true += geod.line_length(lon, lat)
        planar += edge.length
    return planar / true - 1


def statistics(region: Region, graph: Graph, counts: dict) -> dict:
    half = region.half_size
    inside = {e.id: length_inside(e.points, half) for e in graph.edges}
    total = sum(inside.values())
    by_class: dict[str, float] = defaultdict(float)
    sources = {k: defaultdict(float) for k in ("width", "lanes", "oneway", "name")}
    for e in graph.edges:
        by_class[e.road_class] += inside[e.id]
        for key, bucket in sources.items():
            bucket[e.sources[key]] += inside[e.id]
    degree = graph.degree()
    in_core = [n for n, (x, z) in graph.nodes.items() if max(abs(x), abs(z)) <= half]
    share = lambda test: sum(inside[e.id] for e in graph.edges if test(e))
    rounded = lambda d: {k: round(v, 1) for k, v in sorted(d.items(), key=lambda kv: (-kv[1], kv[0]))}
    return {
        "coreAreaKm2": round((2 * half / 1000) ** 2, 2),
        "drivableM": round(total, 1),
        "reachableM": round(share(lambda e: e.main), 1),
        "reachableRatio": round(share(lambda e: e.main) / total, 4) if total else 0,
        "onewayM": round(share(lambda e: e.oneway), 1),
        "bridgeM": round(share(lambda e: e.level > 0), 1),
        "junctions": sum(degree[n] >= 3 for n in in_core),
        "deadEnds": sum(degree[n] == 1 and n not in graph.boundary for n in in_core),
        "separateNetworks": len(graph.components),
        "roadNames": len({e.tags["name"] for e in graph.edges if "name" in e.tags and inside[e.id] > 0}),
        "turnRestrictions": len(graph.restrictions),
        "skippedRestrictions": graph.skipped_restrictions,
        "lengthByClassM": rounded(by_class),
        "lengthBySourceM": {k: rounded(v) for k, v in sources.items()},
        **counts,
    }


def failures(region: Region, graph: Graph, stats: dict, meta: dict, scale: float, fit_error: float,
             elements: list[dict]) -> list[str]:
    problems = []
    station = next((e for e in elements if e["type"] == "node" and e["id"] == region.origin_node), None)
    if station is None or station.get("tags", {}).get("railway") != "station":
        problems.append("The origin node is not a railway station in the snapshot")
    elif math.hypot(*region.project([station["lat"]], [station["lon"]])[0]) > 1:
        problems.append("The configured origin has moved more than 1 m from its OSM node")
    if stats["reachableRatio"] < MIN_REACHABLE:
        problems.append(f"Only {stats['reachableRatio']:.1%} of road length is reachable both ways")
    if abs(scale) > 0.001:
        problems.append(f"Map scale is wrong by {scale:.3%}")
    if fit_error > 0.05:
        problems.append(f"Coordinate conversion error is {fit_error} m")
    if "OpenStreetMap" not in meta.get("attribution", ""):
        problems.append("Attribution is missing")
    for edge in graph.edges:
        if math.dist(edge.points[0], graph.nodes[edge.a]) > 0.05 or math.dist(edge.points[-1], graph.nodes[edge.b]) > 0.05:
            problems.append(f"Edge {edge.id} does not meet its junction")
    return problems
