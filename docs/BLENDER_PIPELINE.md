# Blender pipeline

Blender 5.3.1 at `D:\blender\blender.exe`, driven through Blender MCP or background scripts.

**Main rule:** a live MCP session can't be reproduced. Save every `.blend`, and keep reusable generation and export code in `blender/scripts/`.

## Budgets

| Asset | LOD0 triangles | LOD1 | LOD2 | Textures | Materials |
|---|---|---|---|---|---|
| Hero car | 35k | 12k | 3k | 2 x 2K | 5 |
| Traffic car / SUV | 12k | 4k | 800 | 1 x 1K | 3 |
| Rickshaw | 10k | 3.5k | 700 | 1 x 1K | 3 |
| Scooter / motorcycle + rider | 9k | 3k | 600 | 1 x 1K | 3 |
| Bus / truck | 15k | 5k | 1k | 1 x 2K | 3 |
| Building module | 50-600 | 30-200 | Box | Shared atlas | 1-2 |
| Stall / shop | 3k | 900 | 150 | Shared atlas | 2 |
| Station / landmark | 40k | 12k | 2k | 2 x 2K | 5 |
| Small prop / tree | 300-1.5k | 150-500 | Billboard | Shared atlas | 1 |

"1 x 1K" means one texture set: base colour, normal, and packed occlusion/roughness/metalness (ORM).

Switch at 40 m and 120 m; hide or merge at 350 m.

Current per-file limits are in `tools/assetList.ts`; raises are logged in `DECISIONS.md` (D-034). Art direction and method: `ART_PLAN.md`.

## Scene rules

- Metric, scale 1.0. Z up in Blender; the exporter converts to Y up.
- Vehicle nose points **+Y in Blender**, which becomes -Z in game.
- Apply scale and rotation. No negative scale.
- No cameras or lights in exports.

## Naming

| Kind | Pattern | Example |
|---|---|---|
| Vehicle | `VEH_<Name>_LOD<n>` | `VEH_Hatchback_LOD0` |
| Wheel | `VEH_<Name>_Wheel<FL/FR/RL/RR>` | `VEH_Hatchback_WheelFL` |
| Damage part | `VEH_<Name>_<Zone>_D<n>` | `VEH_Hatchback_Front_D1` |
| Environment | `ENV_<Name>_<Variant>_LOD<n>` | `ENV_VadaPavStall_A_LOD0` |
| Building module | `BLD_<Style>_<Part>_<Variant>` | `BLD_Society_Middle_A` |
| Collision | `COL_<Name>_<Part>` | `COL_Hatchback_Body` |
| Socket | `SOCKET_<Purpose>` | `SOCKET_Exhaust` |
| Material | `MAT_<Name>` | `MAT_PaintRed` |
| Texture | `TEX_<Asset>_<BC/N/ORM>_<Size>` | `TEX_Hatchback_ORM_2K` |

## Vehicles

- Origin at ground level, midway between the axles.
- Wheels are separate objects. Pivot at the hub centre; spin axis along local X.
- Wheel positions must match the vehicle JSON within 1 cm.
- Empties: `SOCKET_Exhaust`, `SOCKET_HeadlightL/R`, `SOCKET_Driver`, `SOCKET_Camera`.
- Rickshaw wheels: `WheelF`, `WheelRL`, `WheelRR`.
- Paint is its own material so the garage can change its colour.

## Collision

1-4 convex shapes per vehicle, at most 64 vertices each. Props use a box, capsule or one convex shape. Nothing uses its visible mesh.

## UVs and texture density

- UV0 without overlaps on hero assets; atlas or tiling elsewhere.
- 512 px/m on hero assets, 256 px/m on the environment.
- Prefer shared atlases. A new material needs a reason.

## Export

GLB; Y up; modifiers applied; normals and UVs on; tangents only when a normal map needs them; no animation unless required.

Then glTF-Transform removes unused data, merges duplicates, compresses geometry with Meshopt and textures with KTX2.

## Process per asset

1. **Brief:** real dimensions, distinctive features, budget.
2. **Block-out:** check beside a 1.7 m human.
3. **Model**, then UVs, materials, LODs and collision.
4. **Review:** render front, side, rear and three-quarter views. The user approves.
5. **Validate** and export by script.
6. **Optimise.**
7. **View in game** through the asset viewer.
8. **Record** it in `ASSET_MANIFEST.md`.

Start MCP work with `get_addon_status` and `get_scene_info`. Find shader nodes by type, not name. Save before large operations.

External libraries and generators are off. Turning one on, or using anything that costs credits, needs the user's approval and a manifest entry.

## Validator rejects

Wrong names, unapplied scale, bad wheel pivots, missing LODs or collision, budget overruns, missing textures, flipped normals, wrong orientation, unlisted materials.

## Modular buildings

About 40 modules on a 3.0 m wide grid with 3.1 m floors:

| Group | Pieces |
|---|---|
| Ground floor | Shutters, shops, parking, gates |
| Middle floor | Windows, balconies, box grills |
| Roof | Parapet, stair room, water tanks |
| Details | AC units, pipes, dish antennas, clotheslines |

Four styles: old market, housing society, bungalow, commercial. Variation comes from colour, dirt and detail choice.

## Marathi signs

Render sign text in a browser into a texture atlas. Don't rely on Blender text for Devanagari, because joined letters may be wrong. Use an openly licensed font. A Marathi reader checks every sign.

## Order of creation

1. Hatchback -> 2. Rickshaw -> 3. Building kit v1 -> 4. Vada pav stall -> 5. Station front -> 6. Flyover details -> 7. Poles, wires, dividers, trees -> 8. Scooter, bus, truck, generic car -> 9. Tea stall, medical store, petrol pump, rickshaw stand.

SUV, motorcycle, sports car and modified hatchback come after the MVP. Construction sites are a stretch goal.

## Originality

Evoke an era, never copy a specific car. No badges, real logos or real bus-operator branding.
