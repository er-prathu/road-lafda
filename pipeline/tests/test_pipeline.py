import json
from dataclasses import replace

import pytest

from roadlafda_map import rules
from roadlafda_map.__main__ import build
from roadlafda_map.config import ROOT, load_region
from roadlafda_map.features import extract
from roadlafda_map.geometry import clip_line, length, length_inside, relation_polygons
from roadlafda_map.graph import apply_overrides, build_graph
from roadlafda_map.validate import find_issues

REGION = load_region("panvel")


def way(way_id, nodes, at, **tags):
    """A synthetic OSM way whose nodes sit at the given game coordinates."""
    lat, lon = REGION.unproject([p[0] for p in at], [p[1] for p in at])
    return {"type": "way", "id": way_id, "nodes": nodes, "tags": tags,
            "geometry": [{"lat": float(a), "lon": float(o)} for a, o in zip(lat, lon)]}


def road(way_id, nodes, at, **tags):
    return way(way_id, nodes, at, **{"highway": "residential", **tags})


def graph_of(*ways, elements=()):
    return build_graph(REGION, list(elements), list(ways), {})


def test_projection_round_trip_and_axes():
    [(x, z)] = REGION.project([REGION.lat], [REGION.lon])
    assert (x, z) == pytest.approx((0, 0), abs=1e-6)
    [(east_x, _)] = REGION.project([REGION.lat], [REGION.lon + 0.001])
    [(_, north_z)] = REGION.project([REGION.lat + 0.001], [REGION.lon])
    assert east_x == pytest.approx(105, abs=1.5)  # +x is east
    assert north_z == pytest.approx(-111, abs=1.5)  # -z is north


def test_browser_coordinate_fit_is_accurate():
    assert REGION.inverse_fit()["maxErrorM"] < 0.05


def test_clip_line_keeps_pieces_and_marks_cuts():
    pieces = clip_line([(-20, 0), (0, 0), (20, 0), (20, 5), (0, 5)], 10)
    assert [p[0] for p in pieces] == [[(-10, 0), (0, 0), (10, 0)], [(10, 5), (0, 5)]]
    assert pieces[0][1:] == (True, True)
    assert pieces[1][1:] == (True, False)
    assert length_inside([(-20, 0), (20, 0)], 10) == 20
    assert clip_line([(-20, 30), (20, 30)], 10) == []


def test_tag_rules():
    assert rules.is_drivable({"highway": "residential"})
    assert not rules.is_drivable({"highway": "footway"})
    assert not rules.is_drivable({"highway": "service", "access": "no"})
    assert rules.is_drivable({"highway": "service", "access": "no", "motor_vehicle": "yes"})
    assert rules.direction({"oneway": "-1"}) == (-1, "osm")
    assert rules.direction({"junction": "roundabout"}) == (1, "inferred")
    assert rules.width_and_lanes({"highway": "primary"}, False) == (9.0, "inferred", 2, "inferred")
    assert rules.width_and_lanes({"highway": "primary", "width": "12 m", "lanes": "3"}, True) == (12.0, "osm", 3, "osm")
    assert rules.building_height({"building:levels": "4"}) == (12.4, "inferred")
    assert rules.building_height({"building": "yes"}) == (None, None)
    assert rules.level({"bridge": "yes"}) == 1
    assert rules.suspicious_name("Shivaji RoadKYU") and rules.suspicious_name("h")
    assert not rules.suspicious_name("Uran Road")


def test_ways_split_at_shared_nodes_and_connect():
    graph = graph_of(road(1, [1, 2, 3], [(0, 0), (50, 0), (100, 0)]),
                     road(2, [2, 4], [(50, 0), (50, 50)]))
    assert [e.id for e in graph.edges] == ["w1_0", "w1_1", "w2_0"]
    assert graph.degree()["n2"] == 3
    assert all(e.main for e in graph.edges)


def test_reverse_oneway_is_stored_in_driving_direction():
    [edge] = graph_of(road(1, [1, 2], [(0, 0), (50, 0)], oneway="-1")).edges
    assert (edge.a, edge.b, edge.oneway) == ("n2", "n1", True)
    assert edge.points[0] == pytest.approx((50, 0), abs=0.01)


def test_oneway_dead_end_is_not_reachable_both_ways():
    graph = graph_of(road(1, [1, 2], [(0, 0), (50, 0)]),
                     road(2, [2, 3], [(50, 0), (90, 0)], oneway="yes"))
    assert [e.main for e in graph.edges] == [True, False]


def test_road_leaving_the_region_gets_a_boundary_node():
    [edge] = graph_of(road(1, [1, 2], [(0, 0), (5000, 0)])).edges
    assert edge.b in graph_of(road(1, [1, 2], [(0, 0), (5000, 0)])).boundary
    assert length(edge.points) == pytest.approx(REGION.outer, abs=0.01)


def test_overrides_change_delete_and_report_unmatched():
    ways = [road(1, [1, 2], [(0, 0), (50, 0)]), road(2, [3, 4], [(0, 9), (50, 9)])]
    result, changed, unmatched = apply_overrides(ways, {"roads": [
        {"osm_way": 1, "set": {"width": 9}}, {"osm_way": 2, "delete": True}, {"osm_way": 3, "delete": True}]})
    assert [w["id"] for w in result] == [1]
    assert unmatched == [3]
    [edge] = build_graph(REGION, [], result, changed).edges
    assert (edge.width, edge.sources["width"]) == (9.0, "override")


def test_turn_restriction_maps_to_edges():
    relation = {"type": "relation", "id": 9, "tags": {"type": "restriction", "restriction": "no_left_turn"},
                "members": [{"type": "way", "ref": 1, "role": "from"}, {"type": "node", "ref": 2, "role": "via"},
                            {"type": "way", "ref": 2, "role": "to"}]}
    graph = graph_of(road(1, [1, 2], [(0, 0), (50, 0)]), road(2, [2, 3], [(50, 0), (50, 50)]), elements=[relation])
    assert graph.restrictions == [{"kind": "no_left_turn", "via": "n2", "from": ["w1_0"], "to": ["w2_0"]}]


def test_issue_detection_finds_crossings_and_gaps_but_not_bridges():
    crossing = [road(1, [1, 2], [(-20, 0), (20, 0)]), road(2, [3, 4], [(0, -20), (0, 20)])]
    assert "crossing" in {i["kind"] for i in find_issues(REGION, graph_of(*crossing), [])}
    bridge = [crossing[0], road(2, [3, 4], [(0, -20), (0, 20)], bridge="yes")]
    assert "crossing" not in {i["kind"] for i in find_issues(REGION, graph_of(*bridge), [])}
    nearly = [road(1, [1, 2], [(0, 0), (50, 0)]), road(2, [3, 4], [(52, -20), (52, 20)])]
    assert "gap" in {i["kind"] for i in find_issues(REGION, graph_of(*nearly), [])}


def test_multipolygon_rings_split_across_ways():
    outers = [[(0, 0), (10, 0), (10, 10)], [(10, 10), (0, 10), (0, 0)]]
    inners = [[(2, 2), (4, 2), (4, 4), (2, 4), (2, 2)]]
    [polygon] = relation_polygons(outers, inners)
    assert polygon.area == pytest.approx(96)
    assert len(polygon.interiors) == 1


def test_building_features_keep_height_source():
    square = [(0, 0), (10, 0), (10, 10), (0, 10), (0, 0)]
    out, shapes, counts = extract(REGION, [way(5, [1, 2, 3, 4, 1], square, building="yes", height="12")])
    assert out["buildings"][0]["heightSource"] == "osm"
    assert len(shapes) == 1 and counts["buildingsCore"] == 1


def test_real_snapshot_build_is_reproducible_and_matches_committed_files(tmp_path):
    first, second = tmp_path / "a", tmp_path / "b"
    report = build(REGION, first)
    build(REGION, second)
    assert report["passed"], report["failures"]
    committed = ROOT / "public" / "world" / "panvel"
    for name in ("region.json", "graph.json", "features.json", "provenance.json", "report.json"):
        assert (first / name).read_bytes() == (second / name).read_bytes(), name
        assert (first / name).read_bytes() == (committed / name).read_bytes(), f"{name} is stale: run npm run map:build"
    provenance = json.loads((first / "provenance.json").read_text("utf-8"))["edges"]
    graph = json.loads((first / "graph.json").read_text("utf-8"))
    assert set(provenance) == {e["id"] for e in graph["edges"]}
    assert len(graph["edges"]) == len({e["id"] for e in graph["edges"]})


def test_missing_snapshot_is_an_error_not_a_fallback(tmp_path):
    with pytest.raises(FileNotFoundError):
        build(replace(REGION, snapshot=tmp_path / "none.json"), tmp_path)
