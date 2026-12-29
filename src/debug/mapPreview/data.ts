import type { FeaturesFile, GraphFile, ProvenanceFile, RegionFile, ReportFile } from "../../world/mapTypes";

export interface MapData {
  region: RegionFile;
  graph: GraphFile;
  features: FeaturesFile;
  provenance: ProvenanceFile;
  report: ReportFile;
}

async function loadJson<T extends { version: 1 }>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (HTTP ${response.status}). Run "npm run map:build".`);
  const data = (await response.json()) as T;
  if (data.version !== 1) throw new Error(`Unsupported map file version in ${url}`);
  return data;
}

/** There is deliberately no fallback map: if real data is missing, the page says so. */
export async function loadMap(regionId: string): Promise<MapData> {
  const base = `${import.meta.env.BASE_URL}world/${regionId}`;
  const [region, graph, features, provenance, report] = await Promise.all([
    loadJson<RegionFile>(`${base}/region.json`),
    loadJson<GraphFile>(`${base}/graph.json`),
    loadJson<FeaturesFile>(`${base}/features.json`),
    loadJson<ProvenanceFile>(`${base}/provenance.json`),
    loadJson<ReportFile>(`${base}/report.json`),
  ]);
  return { region, graph, features, provenance, report };
}
