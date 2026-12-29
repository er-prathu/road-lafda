import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { distanceToPolyline, reachableBothWays, toLatLon } from "../../src/world/geo";
import type { FeaturesFile, GraphFile, ProvenanceFile, RegionFile, ReportFile } from "../../src/world/mapTypes";

const read = <T>(name: string) =>
  JSON.parse(readFileSync(new URL(`../../public/world/panvel/${name}.json`, import.meta.url), "utf-8")) as T;

const region = read<RegionFile>("region");
const graph = read<GraphFile>("graph");
const features = read<FeaturesFile>("features");
const provenance = read<ProvenanceFile>("provenance");
const report = read<ReportFile>("report");

describe("generated Panvel map", () => {
  it("is centred on the real station node", () => {
    expect(region.origin.osmNode).toBe(2630075009);
    expect(region.origin.lat).toBeCloseTo(18.9894239, 6);
    expect(region.origin.lon).toBeCloseTo(73.122695, 6);
    expect(toLatLon(region, 0, 0).lat).toBeCloseTo(region.origin.lat, 6);
  });

  it("converts game metres back to coordinates", () => {
    const east = toLatLon(region, 1000, 0);
    const north = toLatLon(region, 0, -1000);
    expect((east.lon - region.origin.lon) * 105_300).toBeCloseTo(1000, -1);
    expect((north.lat - region.origin.lat) * 110_700).toBeCloseTo(1000, -1);
  });

  it("has edges that meet their junctions and stay inside the data square", () => {
    for (const edge of graph.edges) {
      const [from, to] = [graph.nodes[edge.from]!, graph.nodes[edge.to]!];
      expect(Math.hypot(edge.points[0]! - from[0], edge.points[1]! - from[1])).toBeLessThan(0.05);
      expect(Math.hypot(edge.points.at(-2)! - to[0], edge.points.at(-1)! - to[1])).toBeLessThan(0.05);
      for (const value of edge.points) expect(Math.abs(value)).toBeLessThanOrEqual(region.outerHalfSize + 0.01);
      expect(provenance.edges[edge.id]).toBeDefined();
    }
  });

  it("agrees with the pipeline about connectivity, checked independently", () => {
    const reachable = reachableBothWays(graph.edges, region.start.edge);
    const main = new Set(graph.edges.filter((e) => e.main).map((e) => e.id));
    expect(reachable).toEqual(main);
    expect(report.stats.reachableRatio).toBeGreaterThanOrEqual(0.9);
    expect(report.passed).toBe(true);
  });

  it("starts on a named road near the station", () => {
    const edge = graph.edges.find((e) => e.id === region.start.edge)!;
    expect(edge.name).toBe(region.start.road);
    expect(edge.main).toBe(true);
    expect(distanceToPolyline(edge.points, region.start.x, region.start.z)).toBeLessThanOrEqual(edge.width / 2);
  });

  it("contains every required layer and its attribution", () => {
    expect(graph.edges.length).toBeGreaterThan(1000);
    expect(features.buildings.length).toBeGreaterThan(1000);
    expect(features.rail.length).toBeGreaterThan(0);
    expect(features.water.length).toBeGreaterThan(0);
    expect(region.attribution).toContain("OpenStreetMap");
  });
});
