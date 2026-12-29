"""Stages 2-5: turn OSM ways into a directed, connected road graph."""

from collections import Counter, defaultdict
from dataclasses import dataclass, field

import networkx as nx

from . import rules
from .config import Region
from .geometry import Point, clip_line, length


@dataclass
class Edge:
    id: str
    way: int
    a: str
    b: str
    points: list[Point]
    tags: dict
    oneway: bool
    width: float
    lanes: int
    level: int
    private: bool
    sources: dict[str, str]
    main: bool = False

    @property
    def length(self) -> float:
        return length(self.points)

    @property
    def road_class(self) -> str:
        return self.tags["highway"]


@dataclass
class Graph:
    nodes: dict[str, Point] = field(default_factory=dict)
    boundary: set[str] = field(default_factory=set)
    edges: list[Edge] = field(default_factory=list)
    restrictions: list[dict] = field(default_factory=list)
    skipped_restrictions: int = 0
    components: list[float] = field(default_factory=list)

    def degree(self) -> Counter:
        degree: Counter = Counter()
        for edge in self.edges:
            degree[edge.a] += 1
            degree[edge.b] += 1
        return degree


def apply_overrides(ways: list[dict], overrides: dict) -> tuple[list[dict], dict[int, set], list[int]]:
    """Return corrected ways, the tags changed per way, and IDs that matched nothing."""
    by_id = {entry["osm_way"]: entry for entry in overrides.get("roads") or []}
    changed: dict[int, set] = {}
    result = []
    for way in ways:
        entry = by_id.pop(way["id"], None)
        if entry is None:
            result.append(way)
        elif not entry.get("delete"):
            values = {k: str(v) for k, v in entry["set"].items()}
            changed[way["id"]] = set(values)
            result.append({**way, "tags": {**way["tags"], **values}})
    return result, changed, sorted(by_id)


def build_graph(region: Region, elements: list[dict], ways: list[dict], changed: dict[int, set]) -> Graph:
    drivable = [w for w in ways if rules.is_drivable(w["tags"]) and len(w["nodes"]) > 1]

    # A node is a junction if two ways use it, a way crosses itself, or a way ends there.
    uses: Counter = Counter()
    for way in drivable:
        uses.update(way["nodes"])
        uses[way["nodes"][0]] += 1
        uses[way["nodes"][-1]] += 1

    graph = Graph()
    edges_by_way: dict[int, list[Edge]] = defaultdict(list)
    for way in drivable:
        nodes = way["nodes"]
        points = region.project([p["lat"] for p in way["geometry"]], [p["lon"] for p in way["geometry"]])
        cuts = [i for i, n in enumerate(nodes) if uses[n] > 1]
        for part, (i, j) in enumerate(zip(cuts, cuts[1:])):
            for edge in _make_edges(graph, region, way, changed.get(way["id"], set()),
                                    f"w{way['id']}_{part}", nodes[i], nodes[j], points[i:j + 1]):
                graph.edges.append(edge)
                edges_by_way[way["id"]].append(edge)

    _add_restrictions(graph, elements, edges_by_way)
    _mark_connectivity(graph)
    return graph


def _make_edges(graph, region, way, changed, edge_id, start, end, points):
    tags = way["tags"]
    heading, oneway_source = rules.direction(tags)
    width, width_source, lanes, lanes_source = rules.width_and_lanes(tags, heading != 0)
    source = lambda tag, value: "override" if tag in changed else value
    pieces = clip_line(points, region.outer)
    for index, (piece, start_cut, end_cut) in enumerate(pieces):
        if length(piece) < 0.01:
            continue
        name = edge_id if len(pieces) == 1 else f"{edge_id}_{index}"
        a = f"b{name}_0" if start_cut else f"n{start}"
        b = f"b{name}_1" if end_cut else f"n{end}"
        graph.boundary.update(n for n, cut in ((a, start_cut), (b, end_cut)) if cut)
        if heading < 0:  # store one-way roads in driving direction
            a, b, piece = b, a, piece[::-1]
        graph.nodes[a], graph.nodes[b] = piece[0], piece[-1]
        yield Edge(
            id=name, way=way["id"], a=a, b=b, points=piece, tags=tags, oneway=heading != 0,
            width=width, lanes=lanes, level=rules.level(tags), private=rules.is_private(tags),
            sources={
                "geometry": "osm",
                "oneway": source("oneway", oneway_source),
                "width": source("width", width_source),
                "lanes": source("lanes", lanes_source),
                "name": source("name", "osm") if "name" in tags else "missing",
            },
        )


def _add_restrictions(graph: Graph, elements: list[dict], edges_by_way: dict[int, list[Edge]]) -> None:
    for relation in elements:
        tags = relation.get("tags", {})
        if relation["type"] != "relation" or tags.get("type") != "restriction":
            continue
        members = defaultdict(list)
        for member in relation["members"]:
            members[member["role"]].append(member)
        via = members["via"]
        kind = tags.get("restriction")
        if not kind or len(via) != 1 or via[0]["type"] != "node":
            graph.skipped_restrictions += 1
            continue
        node = f"n{via[0]['ref']}"
        incoming = [e.id for m in members["from"] for e in edges_by_way.get(m["ref"], [])
                    if e.b == node or (e.a == node and not e.oneway)]
        outgoing = [e.id for m in members["to"] for e in edges_by_way.get(m["ref"], [])
                    if e.a == node or (e.b == node and not e.oneway)]
        if incoming and outgoing:
            graph.restrictions.append({"kind": kind, "via": node, "from": incoming, "to": outgoing})
        else:
            graph.skipped_restrictions += 1


def _mark_connectivity(graph: Graph) -> None:
    directed = nx.DiGraph()
    directed.add_nodes_from(graph.nodes)
    for edge in graph.edges:
        directed.add_edge(edge.a, edge.b)
        if not edge.oneway:
            directed.add_edge(edge.b, edge.a)
    lengths = lambda nodes: sum(e.length for e in graph.edges if e.a in nodes and e.b in nodes)
    strong = max(nx.strongly_connected_components(directed), key=lambda c: (len(c), min(c)), default=set())
    for edge in graph.edges:
        edge.main = edge.a in strong and edge.b in strong
    graph.components = sorted((lengths(c) for c in nx.weakly_connected_components(directed)), reverse=True)
