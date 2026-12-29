"""Everything that is not a drivable road: buildings, rail, water, paths and places."""

from shapely import make_valid
from shapely.geometry import Polygon

from . import rules
from .config import Region
from .geometry import clip_line, flatten, length, relation_polygons, square

RAIL = {"rail", "light_rail", "subway", "narrow_gauge", "construction"}


def flat(points) -> list[float]:
    return [round(v, 2) + 0.0 for point in points for v in point]


def rings(polygon: Polygon) -> list[list[float]]:
    return [flat(ring.coords[:-1]) for ring in (polygon.exterior, *polygon.interiors)]


def extract(region: Region, elements: list[dict]) -> tuple[dict, list[tuple[int, Polygon]], dict]:
    outer = square(region.outer)
    core = square(region.half_size)
    out: dict = {k: [] for k in ("buildings", "platforms", "rail", "water", "waterways", "paths", "signals", "places")}
    shapes: list[tuple[int, Polygon]] = []
    counts = {"buildingsCore": 0, "buildingsWithHeight": 0, "railCoreM": 0.0, "invalidPolygons": 0}

    def points_of(geometry):
        return region.project([p["lat"] for p in geometry], [p["lon"] for p in geometry])

    def polygons_of(element) -> list[Polygon]:
        if element["type"] == "way":
            points = points_of(element["geometry"])
            if len(points) < 4 or element["nodes"][0] != element["nodes"][-1]:
                counts["invalidPolygons"] += 1
                return []
            return flatten(make_valid(Polygon(points)))
        lines = {"outer": [], "inner": []}
        for member in element.get("members", []):
            if member["type"] == "way" and "geometry" in member:
                lines["inner" if member["role"] == "inner" else "outer"].append(points_of(member["geometry"]))
        found = relation_polygons(lines["outer"], lines["inner"])
        counts["invalidPolygons"] += not found
        return found

    for element in elements:
        tags = element.get("tags", {})
        kind, name = element["type"], tags.get("name")
        named = {"name": name} if name else {}

        if kind == "node":
            [(x, z)] = region.project([element["lat"]], [element["lon"]])
            if max(abs(x), abs(z)) > region.outer:
                continue
            if tags.get("highway") == "traffic_signals":
                out["signals"].append(flat([(x, z)]))
            elif name:
                out["places"].append(_place(element["id"], tags, x, z))
            continue

        if tags.get("building", "no") != "no":
            height, source = rules.building_height(tags)
            for polygon in polygons_of(element):
                if polygon.area < 1 or not polygon.intersects(outer):
                    continue
                item = {"id": element["id"], "kind": tags["building"], "rings": rings(polygon), **named}
                if height:
                    item |= {"height": round(height, 1), "heightSource": source}
                out["buildings"].append(item)
                if kind == "way" and rules.level(tags) == 0:
                    shapes.append((element["id"], polygon))
                if polygon.representative_point().within(core):
                    counts["buildingsCore"] += 1
                    counts["buildingsWithHeight"] += height is not None
        elif tags.get("railway") == "platform":
            if kind == "way" and element["nodes"][0] == element["nodes"][-1]:
                out["platforms"] += [{"id": element["id"], "rings": rings(p), **named} for p in polygons_of(element)]
        elif kind == "way" and tags.get("railway") in RAIL:
            points = points_of(element["geometry"])
            for piece, _, _ in clip_line(points, region.outer):
                out["rail"].append({"id": element["id"], "points": flat(piece), "level": rules.level(tags),
                                    "construction": tags["railway"] == "construction", **named})
            if tags["railway"] != "construction":
                counts["railCoreM"] += sum(length(p) for p, _, _ in clip_line(points, region.half_size))
        elif tags.get("natural") == "water" or tags.get("landuse") in ("reservoir", "basin"):
            for polygon in polygons_of(element):
                for part in flatten(polygon.intersection(outer)):
                    out["water"].append({"id": element["id"], "rings": rings(part), **named})
        elif kind == "way" and "waterway" in tags:
            for piece, _, _ in clip_line(points_of(element["geometry"]), region.outer):
                out["waterways"].append({"id": element["id"], "kind": tags["waterway"], "points": flat(piece), **named})
        elif kind == "way" and tags.get("highway") in rules.PATHS:
            for piece, _, _ in clip_line(points_of(element["geometry"]), region.outer):
                out["paths"].append({"id": element["id"], "points": flat(piece), "level": rules.level(tags)})

        # A named school or temple may also be a building, so this is not an elif.
        if name and "amenity" in tags and "bounds" in element:
            b = element["bounds"]
            [(x, z)] = region.project([(b["minlat"] + b["maxlat"]) / 2], [(b["minlon"] + b["maxlon"]) / 2])
            if max(abs(x), abs(z)) <= region.outer:
                out["places"].append(_place(element["id"], tags, x, z))

    counts["railCoreM"] = round(counts["railCoreM"], 1)
    return out, shapes, counts


def _place(osm_id: int, tags: dict, x: float, z: float) -> dict:
    kind = tags.get("place") or ("station" if "railway" in tags else tags.get("amenity"))
    item = {"id": osm_id, "kind": kind, "name": tags["name"], "at": flat([(x, z)])}
    if "name:mr" in tags:
        item["nameMr"] = tags["name:mr"]
    return item
