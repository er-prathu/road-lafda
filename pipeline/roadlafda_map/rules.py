"""Tag rules: what is drivable, and how to fill in values that OSM lacks."""

import re

LANE_WIDTH = 3.2

# Metres. One-way trunk roads are mapped once per carriageway.
DEFAULT_WIDTH = {
    "motorway": 10.5, "trunk": 10.5, "primary": 9.0, "secondary": 8.0, "tertiary": 7.0,
    "motorway_link": 6.5, "trunk_link": 6.5, "primary_link": 6.0, "secondary_link": 6.0,
    "tertiary_link": 5.5, "unclassified": 6.0, "residential": 5.5, "living_street": 4.5,
    "road": 5.5, "service": 4.0,
}
DRIVABLE = frozenset(DEFAULT_WIDTH)
PATHS = frozenset({"footway", "path", "pedestrian", "steps", "cycleway", "track"})


def is_drivable(tags: dict) -> bool:
    if tags.get("highway") not in DRIVABLE or tags.get("area") == "yes":
        return False
    # The most specific tag wins, as in OSM access rules.
    for key in ("motorcar", "motor_vehicle", "vehicle", "access"):
        if key in tags:
            return tags[key] != "no"
    return True


def is_private(tags: dict) -> bool:
    return any(tags.get(k) in ("private", "delivery") for k in ("access", "vehicle", "motor_vehicle", "motorcar"))


def number(value: str | None) -> float | None:
    """First number in a tag such as '7.5', '7.5 m' or '2;3'. Feet are ignored."""
    if not value or "'" in value or "ft" in value:
        return None
    match = re.match(r"\s*(\d+(?:\.\d+)?)", value)
    result = float(match.group(1)) if match else None
    return result if result else None


def level(tags: dict) -> int:
    """Vertical order: an explicit layer, otherwise bridge = 1 and tunnel = -1."""
    try:
        return int(tags["layer"])
    except (KeyError, ValueError):
        pass
    if tags.get("bridge", "no") != "no":
        return 1
    return -1 if tags.get("tunnel", "no") not in ("no", "building_passage") else 0


def direction(tags: dict) -> tuple[int, str]:
    """1 = along the way, -1 = against it, 0 = both. Second value is the source."""
    value = tags.get("oneway")
    if value in ("yes", "1", "true"):
        return 1, "osm"
    if value in ("-1", "reverse"):
        return -1, "osm"
    if value == "no":
        return 0, "osm"
    if tags.get("junction") in ("roundabout", "circular") or tags.get("highway") == "motorway":
        return 1, "inferred"
    return 0, "inferred"


def width_and_lanes(tags: dict, oneway: bool) -> tuple[float, str, int, str]:
    lanes_tag = number(tags.get("lanes"))
    width = number(tags.get("width"))
    if width is not None:
        width_source = "osm"
    elif lanes_tag:
        width, width_source = lanes_tag * LANE_WIDTH, "inferred"
    else:
        width, width_source = DEFAULT_WIDTH[tags["highway"]], "inferred"
    if lanes_tag:
        return width, width_source, max(1, int(lanes_tag)), "osm"
    minimum = 1 if oneway else 2
    return width, width_source, max(minimum, int(width // LANE_WIDTH)), "inferred"


def building_height(tags: dict) -> tuple[float | None, str | None]:
    """Known heights only. Guessing the rest belongs to the building stage."""
    height = number(tags.get("height"))
    if height:
        return height, "osm"
    levels = number(tags.get("building:levels"))
    return (levels * 3.1, "inferred") if levels else (None, None)


def suspicious_name(name: str) -> bool:
    return len(name.strip()) < 3 or bool(re.search(r"[a-z][A-Z]{2,}$", name))
