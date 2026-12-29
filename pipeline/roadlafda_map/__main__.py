"""Command line: python -m roadlafda_map fetch|build <region>"""

import json
import sys
from collections import Counter
from pathlib import Path

import yaml

from .config import ROOT, Region, load_region
from .features import extract, flat
from .fetch import fetch, load_snapshot
from .graph import apply_overrides, build_graph
from .validate import choose_start, failures, find_issues, scale_error, statistics


def write(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8", newline="\n")


def build(region: Region, out: Path) -> dict:
    elements, meta = load_snapshot(region)
    elements.sort(key=lambda e: (e["type"], e["id"]))  # output must not depend on server order
    overrides = yaml.safe_load(region.overrides.read_text("utf-8")) or {}
    roads = [e for e in elements if e["type"] == "way" and "highway" in e.get("tags", {})]
    ways, changed, unmatched = apply_overrides(roads, overrides)

    graph = build_graph(region, elements, ways, changed)
    features, building_shapes, counts = extract(region, elements)
    stats = statistics(region, graph, counts)
    fit = region.inverse_fit()
    scale = scale_error(region, graph.edges)
    issues = find_issues(region, graph, building_shapes)
    failed = failures(region, graph, stats, meta, scale, fit["maxErrorM"], elements)
    start = choose_start(graph)

    edges = []
    for e in graph.edges:
        item = {"id": e.id, "way": e.way, "from": e.a, "to": e.b, "class": e.road_class, "points": flat(e.points),
                "length": round(e.length, 2), "width": round(e.width, 2), "lanes": e.lanes, "oneway": e.oneway,
                "level": e.level, "main": e.main}
        for key, tag in (("name", "name"), ("nameMr", "name:mr"), ("surface", "surface"), ("maxspeed", "maxspeed")):
            if tag in e.tags:
                item[key] = e.tags[tag]
        if e.private:
            item["private"] = True
        edges.append(item)

    e0, n0 = region.origin_projected
    out.mkdir(parents=True, exist_ok=True)
    write(out / "region.json", {
        "version": 1, "id": region.id, "name": region.name, "crs": region.crs,
        "origin": {"name": region.origin_name, "osmNode": region.origin_node, "lat": region.lat, "lon": region.lon,
                   "easting": round(e0, 3), "northing": round(n0, 3)},
        "halfSize": region.half_size, "outerHalfSize": region.outer, "toLatLon": fit, "start": start,
        "attribution": meta["attribution"], "licence": meta["licence"],
        "osmDataTimestamp": meta["osmDataTimestamp"], "snapshotSha256": meta["sha256"],
    })
    write(out / "graph.json", {
        "version": 1,
        "nodes": {k: [round(v, 2) + 0.0 for v in p] for k, p in sorted(graph.nodes.items())},
        "boundary": sorted(graph.boundary), "edges": edges, "restrictions": graph.restrictions,
    })
    write(out / "features.json", {"version": 1, **features})
    write(out / "provenance.json", {"version": 1, "edges": {e.id: e.sources for e in graph.edges}})
    report = {"version": 1, "passed": not failed, "failures": failed, "scaleError": round(scale, 6),
              "stats": stats, "unmatchedOverrides": unmatched, "issues": issues}
    write(out / "report.json", report)
    return report


def main() -> None:
    if len(sys.argv) != 3 or sys.argv[1] not in ("fetch", "build"):
        raise SystemExit(__doc__)
    region = load_region(sys.argv[2])
    if sys.argv[1] == "fetch":
        return fetch(region)
    report = build(region, ROOT / "public" / "world" / region.id)
    print(json.dumps(report["stats"], indent=2))
    print("Issues to review:", dict(Counter(i["kind"] for i in report["issues"])))
    print(f"Scale error: {report['scaleError']:.4%}")
    if report["failures"]:
        raise SystemExit("FAILED\n" + "\n".join(report["failures"]))
    print("PASSED")


if __name__ == "__main__":
    main()
