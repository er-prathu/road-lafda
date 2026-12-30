/** Rebuilds every GLB with Blender, then validates them. `npm run assets:build`; add names to limit it. */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { ASSETS } from "./assetList.ts";
import { parseGlb, validate } from "./assetRules.ts";
import { optimise } from "./optimize-assets.ts";

const args = process.argv.slice(2);
if (!args.includes("--check")) {
  const blender = process.env["BLENDER"] ?? "D:\\blender\\blender.exe";
  const run = spawnSync(blender, ["--background", "--factory-startup", "--python-exit-code", "1",
    "--python", "blender/scripts/build.py", "--", ...args], { stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
  for (const line of (run.stdout ?? "").split("\n")) if (line.startsWith("BUILT")) console.log(line);
  if (run.status !== 0) {
    console.error(run.stdout, run.error?.message ?? "");
    process.exit(1);
  }
}

let failed = false;
for (const [name, rules] of Object.entries(ASSETS)) {
  const file = `blender/exports/${name}.glb`;
  if (!existsSync(file)) {
    console.error(`${name}: missing`);
    failed = true;
    continue;
  }
  const data = readFileSync(file);
  const { problems, triangles } = validate(parseGlb(data), rules);
  const shown = rules.base ? triangles.join(" / ") : `${triangles.length} modules, max ${Math.max(...triangles)}`;
  console.log(`${name}: ${problems.length ? "FAIL" : "ok"}  triangles ${shown}  ${(data.length / 1024).toFixed(0)} KB`);
  for (const problem of problems) console.error(`  ${problem}`);
  failed ||= problems.length > 0;
  // Only a file that passes is allowed to ship.
  if (!problems.length && !args.includes("--check")) {
    const shipped = await optimise(file, `public/assets/models/${name}.glb`);
    console.log(`  shipped ${(shipped / 1024).toFixed(0)} KB`);
  }
}
process.exit(failed ? 1 : 0);
