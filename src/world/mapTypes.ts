/** Shapes of the files written by `pipeline/`. Change both together. */

export type Ring = number[]; // flat [x0, z0, x1, z1, ...] in game metres

export interface RegionFile {
  version: 1;
  id: string;
  name: string;
  crs: string;
  origin: { name: string; osmNode: number; lat: number; lon: number; easting: number; northing: number };
  halfSize: number;
  outerHalfSize: number;
  toLatLon: { lat: number[]; lon: number[]; maxErrorM: number };
  start: { x: number; z: number; headingDeg: number; edge: string; road: string; distanceToOriginM: number };
  attribution: string;
  licence: string;
  osmDataTimestamp: string;
  snapshotSha256: string;
}

export interface RoadEdge {
  id: string;
  way: number;
  from: string;
  to: string;
  class: string;
  points: number[];
  length: number;
  width: number;
  lanes: number;
  oneway: boolean;
  level: number;
  /** Part of the network reachable in both directions. */
  main: boolean;
  name?: string;
  nameMr?: string;
  surface?: string;
  maxspeed?: string;
  private?: boolean;
}

export interface GraphFile {
  version: 1;
  nodes: Record<string, [number, number]>;
  boundary: string[];
  edges: RoadEdge[];
  restrictions: { kind: string; via: string; from: string[]; to: string[] }[];
}

export interface Area {
  id: number;
  rings: Ring[];
  name?: string;
}

export interface Line {
  id: number;
  points: number[];
  name?: string;
}

export interface FeaturesFile {
  version: 1;
  buildings: (Area & { kind: string; height?: number; heightSource?: string })[];
  platforms: Area[];
  water: Area[];
  waterways: (Line & { kind: string })[];
  rail: (Line & { level: number; construction: boolean })[];
  paths: (Line & { level: number })[];
  signals: [number, number][];
  places: { id: number; kind: string; name: string; nameMr?: string; at: [number, number] }[];
}

export type ValueSource = "osm" | "override" | "inferred" | "missing";

export interface ProvenanceFile {
  version: 1;
  edges: Record<string, Record<"geometry" | "oneway" | "width" | "lanes" | "name", ValueSource>>;
}

export interface Issue {
  kind: "crossing" | "gap" | "building" | "name";
  text: string;
  at: [number, number];
  lat: number;
  lon: number;
  ways: number[];
}

export interface ReportFile {
  version: 1;
  passed: boolean;
  failures: string[];
  scaleError: number;
  unmatchedOverrides: number[];
  issues: Issue[];
  stats: {
    coreAreaKm2: number;
    drivableM: number;
    reachableM: number;
    reachableRatio: number;
    onewayM: number;
    bridgeM: number;
    junctions: number;
    deadEnds: number;
    separateNetworks: number;
    roadNames: number;
    turnRestrictions: number;
    buildingsCore: number;
    buildingsWithHeight: number;
    railCoreM: number;
    lengthByClassM: Record<string, number>;
    lengthBySourceM: Record<string, Record<string, number>>;
  };
}
