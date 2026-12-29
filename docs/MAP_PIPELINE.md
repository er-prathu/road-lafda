# Map pipeline

Offline Python turns open map data into chunks the game can load. The browser never contacts a map service.

## Measured Panvel data

2 x 2 km box: south 18.9804, west 73.1116, north 18.9984, east 73.1306. Queried 2026-12-29.

| Measure | Value |
|---|---|
| Drivable road | 81.8 km, about 900 junctions |
| Largest network reachable in both directions | 73.5 of 78.5 km (94%), counting segments fully inside the box |
| Roads with names | 23.7 km (29%) |
| Roads with lane counts | 9.4 km (11%) |
| Roads tagged one-way | 24.1 km |
| Roads with width / Marathi name | 0 / 0 |
| Turn restrictions | 1 |
| Road segments under 2 m | 255 of 3,315 |
| Buildings | 2,313; 16 to 350 per 500 m cell |
| Buildings with height or levels | At most 114 (75 height, 39 levels) |
| Key structures | Panvel Flyover, New Panvel Flyover, Panvel Underpass, station footbridge and subway |
| Rail | Station, 5 platforms, Konkan Railway, freight corridor viaduct |

**Conclusion:** road layout is strong. Widths, heights and signs must be inferred or corrected. Known name errors include "Shivaji RoadKYU" and "h".

## What is built (milestone M1)

Stages 1-5 and 10 work. Run `npm run map:build`; code is in `pipeline/roadlafda_map/`.

| Output in `public/world/panvel/` | Contents |
|---|---|
| `region.json` | Origin, size, start position, attribution, checksum, quadratic game-to-lat/lon fit |
| `graph.json` | Nodes, directed edges, turn restrictions |
| `features.json` | Buildings, platforms, rail, water, paths, signals, places |
| `provenance.json` | Source of each edge attribute |
| `report.json` | Statistics, validation result, issues to review |

TypeScript shapes are in `src/world/mapTypes.ts`. Change them with the pipeline.

**Latest build** (snapshot 2026-12-29): 78.7 km drivable, 96.7% reachable both ways, 828 junctions, 2,164 buildings (91 with known height), 27.9 km of rail, scale error 0.008%. These differ from the planning query below because it used slightly different counting.

**To review:** 25 near-miss road ends, 1 road through a building, 4 suspicious names.

**Not built:** tiny-segment merging, junction clustering and polygons, elevation, meshes, collision, chunks, Overture comparison.

Data kept: a 2 x 2 km core plus a 300 m margin.

## Sources

| Data | Source | Licence notes |
|---|---|---|
| Roads, rail, water, places | OpenStreetMap | ODbL; attribution required |
| Extra buildings | Overture Maps buildings | ODbL; check coverage in Phase 2 |
| Terrain (Phase 13) | Copernicus GLO-30 | Free, with required notice; copy exact wording from the current licence |
| Local corrections | The user's own photos and notes | Record as `override` |

**Never use** Google Maps, Street View or Earth, including tracing.

**Publishing:** the finished world is probably a "Produced Work", and the processed graph probably a derived database. Publish processed map data under ODbL and credit "© OpenStreetMap contributors". This isn't legal advice.

## Stages

| # | Stage | Output |
|---|---|---|
| 1 | Fetch | Raw snapshot with date and checksum. Run by hand only |
| 2 | Normalise | Clean tags, clip with a 300 m margin, project to EPSG:32643, subtract origin |
| 3 | Override | Apply `overrides/<region>.yaml` by OSM ID |
| 4 | Graph | Directed nodes and edges, restrictions, connectivity |
| 5 | Infer | Widths, lanes, surfaces, building heights |
| 6 | Elevation | Heights for bridges, ramps and underpasses |
| 7 | Mesh | Road ribbons, junctions, kerbs, markings, collision |
| 8 | Populate | Buildings, stalls, poles, trees from a fixed seed (Phase 4) |
| 9 | Chunk | 250 m tiles at three detail levels |
| 10 | Validate | Report, preview image, pass/fail |

Each stage reads files and writes files, so it can be rerun alone. The same snapshot, overrides and seed must give identical output.

## Projection to game axes

`x = easting - originEasting`, `z = -(northing - originNorthing)`, `y = height`.

Panvel origin: 18.9894239 N, 73.1226950 E (OSM station node).

Chunk ID: `floor(x / 250)`, `floor(z / 250)`.

## Rules for missing or wrong data

| Problem | Rule |
|---|---|
| Road width | Override -> `width` -> lanes x 3.2 m -> class default |
| Building height | Override -> `height` -> levels x 3.1 m -> area and type rule with seeded variation |
| Tiny segments | Merge under 2 m, keeping junction connections |
| Messy junctions | Cluster nodes within 12 m, only if connected and on the same layer |
| Crossing without a shared node | Different layers: grade-separated. Same layer: flag for review |
| Road through building | Trim the building by up to 2 m; otherwise flag |
| One-way | Follow tags; `-1` means reversed. Roundabouts are implicitly one-way |
| Road names | Keep OSM names; add Marathi through a reviewed translation file |
| Isolated roads | Keep as scenery; exclude from routes and spawns |
| Private/service roads | Drivable, but excluded from routes |

**Default widths (metres)**

| Trunk (per carriageway) | Primary | Secondary | Tertiary | Residential | Service |
|---|---|---|---|---|---|
| 10.5 | 9 | 8 | 7 | 5.5 | 4 |

## Elevation solver

Heights are sampled every 10 m along structures and solved together.

- Ground is y = 0 for the MVP.
- Clearance: 5.5 m above roads, 6.5 m above electrified rail.
- Deck depth: 1.2-1.5 m, so road decks sit at least 6.7 m up, and 7.7 m over rail.
- Maximum slope: 5% on main roads, 7% on ramps.
- Minimise changes in slope for smooth driving.
- If limits conflict, report it. Fix with an override, never silently.

OSM often starts a bridge where the structure starts, so ramps may need to extend along the connecting road.

## Junctions

1. Offset every road edge by half its width.
2. Join neighbouring edges with 3-6 m corner curves.
3. Fill the resulting polygon as one flat surface.
4. End road ribbons at the polygon border.
5. Hand-check the 20 busiest; use an override polygon if automatic results fail.

## Collision

- Roads: simplified triangles. Buildings: convex shapes. Barriers: continuous walls.
- Overlap chunk borders by 0.5 m.
- Store surface type per triangle group.
- Add an invisible boundary at the region edge, disguised with barricades and roadwork.

## Building generation (Phase 4)

- Handcrafted landmarks replace specific OSM IDs.
- Footprints get ground, middle and roof modules from the Blender kit.
- Styles by area: market, housing society, bungalow, commercial, station.
- Empty areas get procedural buildings, marked `procedural`, never blocking real roads.
- Curated zones control stalls, wires and signs.

## Runtime files

```text
public/world/panvel/
|- region.json        bounds, origin, chunk list, data date, attribution
|- graph.json         nodes, edges, lanes, restrictions, names
|- provenance.json    source of each value
|- chunks/<x>_<z>/
   |- lod0.glb  lod1.glb  lod2.glb
   |- collision.bin
   |- props.json      instance lists
```

Edge fields: ID, from, to, points, width, lanes, one-way, class, surface, name, Marathi name, layer, speed.

Only `graph.json` and `region.json` load at start. `provenance.json` is for tools and is not loaded in play.

## Validation

**Fails the build:** invalid geometry, road gap over 5 cm, step over 3 cm, slope over limit, clearance too low, under 90% of road length reachable both ways, oversized chunk, missing attribution.

**Warnings to review:** unmatched override, suspicious name, large inferred area, overlapping building.

The report states the percentage of road length and buildings from each source.

## Override example

```yaml
roads:
  - osm_way: 123456789      # placeholder ID
    set: { width: 7.5, name_mr: "..." }
    reason: "Measured on site"
    date: 2027-01-10
```

## Adding another city

1. Add a region config with bounds, origin, projection and style.
2. Fetch, build and read the report.
3. Write overrides.
4. Add landmarks.

If this needs code changes, improve the pipeline first.
