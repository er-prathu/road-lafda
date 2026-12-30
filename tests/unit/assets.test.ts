import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ASSETS } from "../../tools/assetList";
import { parseGlb, validate, type Glb } from "../../tools/assetRules";

const load = () => parseGlb(new Uint8Array(readFileSync("public/assets/models/veh-hatchback.glb")));
const rules = ASSETS["veh-hatchback"]!;
// Shipped files are compressed, so these checks use the node and material data, which isn't.
const problems = (breakIt: (glb: Glb) => void) => {
  const glb = load();
  for (const mesh of glb.json.meshes ?? []) mesh.primitives = [];
  breakIt(glb);
  return validate(glb, rules).problems.join("\n");
};
const node = (glb: Glb, name: string) => glb.json.nodes!.find((n) => n.name === name)!;

describe("asset validator rejects deliberately broken files", () => {
  it("accepts the unbroken node layout", () => expect(problems(() => {})).toBe(""));
  it.each<[string, (glb: Glb) => void]>([
    ["bad name", (g) => { node(g, "SOCKET_Camera").name = "Cube.001"; }],
    ["unapplied scale", (g) => { node(g, "VEH_Hatchback_LOD0").scale = [2, 1, 1]; }],
    ["unapplied rotation", (g) => { node(g, "VEH_Hatchback_LOD0").rotation = [0, 0.7071, 0, 0.7071]; }],
    ["bad wheel pivot", (g) => { node(g, "VEH_Hatchback_WheelFL").translation = [0, 0, 0]; }],
    ["missing WheelRR", (g) => { node(g, "VEH_Hatchback_WheelRR").name = "VEH_Hatchback_Spare"; }],
    ["missing LOD2", (g) => { node(g, "VEH_Hatchback_LOD2").name = "VEH_Hatchback_Old"; }],
    ["missing collision", (g) => { node(g, "COL_Hatchback_Body").name = "ENV_Box"; }],
    ["too many materials", (g) => { for (let i = 0; i < 4; i++) g.json.materials!.push({ name: `MAT_${i}` }); }],
    ["wrong orientation", (g) => { node(g, "SOCKET_Exhaust").translation = [0, 0, -2]; }],
  ])("%s", (message, breakIt) => expect(problems(breakIt)).toContain(message));
});
