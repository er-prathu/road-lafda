export const LAYERS = {
  buildings: "Buildings",
  water: "Water",
  rail: "Railways and platforms",
  paths: "Footpaths and steps",
  roads: "Drivable roads",
  connectivity: "Connectivity check",
  oneway: "One-way arrows",
  junctions: "Junctions",
  signals: "Traffic signals",
  names: "Road names",
  places: "Places",
  issues: "Data issues",
  grid: "2 × 2 km boundary",
} as const;

export type LayerId = keyof typeof LAYERS;

export const DEFAULT_LAYERS: ReadonlySet<LayerId> = new Set<LayerId>([
  "buildings", "water", "rail", "paths", "roads", "oneway", "names", "places", "grid",
]);
