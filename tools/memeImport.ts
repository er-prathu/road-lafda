/**
 * Bundles cleared recordings from a discovery manifest into the game. It copies files you already have;
 * it downloads nothing. `npm run memes:add -- <meme-manifest.json> <folder with your audio files>`
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { missing } from "./meme-discovery/discover.ts";

export interface Shipped { event: string; file: string; recordedBy: string; licence: string; evidence: string; sourceId: string }

/** Adds what qualifies to `clips`; returns the files to copy and why the rest were left out. */
export function plan(manifest: unknown, clips: Shipped[], has: (name: string) => boolean) {
  const copies: { from: string; to: string }[] = [], skipped: string[] = [];
  const list = (manifest as { clips?: unknown[] })?.clips;
  for (const entry of Array.isArray(list) ? list : []) {
    const c = entry as Record<string, unknown>;
    const s = (key: string) => (typeof c[key] === "string" ? (c[key] as string) : "");
    const id = s("id"), name = s("title") || id, file = s("file");
    const problems = missing({
      status: "cleared", rightsHolder: s("rightsHolder"), permission: s("permission"), evidence: s("evidence"),
      date: s("date"), redistribution: c["redistribution"] === true, localFile: file,
    });
    if (!/^[0-9a-f-]{8,64}$/i.test(id)) problems.push("a valid audio id");
    if (problems.length) skipped.push(`${name}: missing ${problems.join(", ")}`);
    else if (!s("event")) skipped.push(`${name}: the game has no ${s("category")} event yet`);
    else if (!has(file)) skipped.push(`${name}: ${file} is not in the audio folder`);
    else {
      const to = `${id}${extname(file).toLowerCase()}`;
      if (clips.some((x) => x.file === to && x.event === s("event"))) continue;
      clips.push({ event: s("event"), file: to, recordedBy: s("rightsHolder"), licence: s("permission"), evidence: s("evidence"), sourceId: id });
      copies.push({ from: file, to });
    }
  }
  return { copies, skipped };
}

if (import.meta.main) {
  const [path, folder] = process.argv.slice(2);
  if (!path || !folder) throw new Error("Usage: npm run memes:add -- <meme-manifest.json> <audio folder>");
  const target = "content/memes/clips.json", out = "public/assets/audio/memes";
  const shipped = JSON.parse(readFileSync(target, "utf8")) as { note: string; clips: Shipped[] };
  const { copies, skipped } = plan(JSON.parse(readFileSync(path, "utf8")), shipped.clips, (f) => existsSync(join(folder, f)));
  mkdirSync(out, { recursive: true });
  for (const c of copies) copyFileSync(join(folder, c.from), join(out, c.to));
  if (copies.length) writeFileSync(target, `${JSON.stringify(shipped, null, 2)}\n`);
  console.log(`Added ${copies.length}. ${skipped.length ? `Skipped:\n  ${skipped.join("\n  ")}` : ""}`);
  if (copies.length) console.log("Now record each file in docs/ASSET_MANIFEST.md.");
}
