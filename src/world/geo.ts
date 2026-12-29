import type { RegionFile, RoadEdge } from "./mapTypes";

/** Game metres back to latitude and longitude, using the fit computed by the pipeline. */
export function toLatLon(region: RegionFile, x: number, z: number): { lat: number; lon: number } {
  const terms = [1, x, z, x * x, x * z, z * z];
  const apply = (c: number[]) => terms.reduce((sum, term, i) => sum + term * (c[i] ?? 0), 0);
  return { lat: region.origin.lat + apply(region.toLatLon.lat), lon: region.origin.lon + apply(region.toLatLon.lon) };
}

export function distanceToPolyline(points: number[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i + 3 < points.length; i += 2) {
    const ax = points[i]!, az = points[i + 1]!, bx = points[i + 2]!, bz = points[i + 3]!;
    const dx = bx - ax, dz = bz - az;
    const lengthSq = dx * dx + dz * dz;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / lengthSq));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
}

/** IDs of edges that can be driven to from `startEdge` and driven back to it, obeying one-ways. */
export function reachableBothWays(edges: RoadEdge[], startEdge: string): Set<string> {
  const start = edges.find((e) => e.id === startEdge);
  if (!start) return new Set();
  const forward = new Map<string, string[]>();
  const backward = new Map<string, string[]>();
  const link = (map: Map<string, string[]>, a: string, b: string) => {
    const list = map.get(a);
    if (list) list.push(b);
    else map.set(a, [b]);
  };
  for (const e of edges) {
    link(forward, e.from, e.to);
    link(backward, e.to, e.from);
    if (!e.oneway) {
      link(forward, e.to, e.from);
      link(backward, e.from, e.to);
    }
  }
  const search = (map: Map<string, string[]>) => {
    const seen = new Set([start.from]);
    const queue = [start.from];
    for (let node = queue.pop(); node !== undefined; node = queue.pop()) {
      for (const next of map.get(node) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  };
  const out = search(forward), back = search(backward);
  const both = (node: string) => out.has(node) && back.has(node);
  return new Set(edges.filter((e) => both(e.from) && both(e.to)).map((e) => e.id));
}
