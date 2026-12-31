import { describe, expect, it } from "vitest";
import {
  addRows, DEFAULT_FILTERS, emptyResults, exclusion, manifest, missing, noRights, searchUrl, select, toCandidate,
} from "../../tools/meme-discovery/discover";
import { plan, type Shipped } from "../../tools/memeImport";

const row = (over: Record<string, unknown> = {}) => ({
  id: "0000aaaa-1111", title: "bhai crash ho gaya", description: "hindi meme", tags: ["hindi"], category: "memes",
  dmca: false, explicit: false, moderationStatus: "ok", textModeration: { title: "ok" },
  properties: { duration: 2000 }, stats: { playedCount: 500, downloadCount: 20 }, social: { likeCount: 3 },
  permalink: "https://tuna.voicemod.net/sound/0000aaaa-1111", ...over,
});

describe("meme discovery", () => {
  it("excludes takedowns, explicit and unflagged abuse, and music", () => {
    expect(exclusion(row())).toBeNull();
    expect(exclusion(row({ dmca: true }))).toBe("takedown");
    expect(exclusion(row({ explicit: true }))).toBe("explicit");
    expect(exclusion(row({ textModeration: { transcription: "flagged" } }))).toBe("explicit");
    expect(exclusion(row({ tags: ["abuse"] }))).toBe("explicit"); // flagged safe by the dataset
    expect(exclusion(row({ category: "music" }))).toBe("music");
    expect(exclusion(row({ title: "Hindi song loop" }))).toBe("music");
  });

  it("removes duplicate ids, categorises, filters and ranks", () => {
    const results = emptyResults();
    const other = row({ id: "0000bbbb-2222", title: "police siren", description: "", tags: [], stats: { playedCount: 9000 } });
    addRows(results, [{ row: row() }, { row: row() }, { row: other }, { row: row({ id: "0000cccc-3333", explicit: true }) }]);
    expect([results.found.size, results.excluded.size]).toEqual([2, 1]);
    expect(results.found.get("0000aaaa-1111")!.categories).toEqual(["crash"]);
    expect(select(results.found.values(), DEFAULT_FILTERS).map((c) => c.id)).toEqual(["0000aaaa-1111"]);
    const all = { ...DEFAULT_FILTERS, indianOnly: false };
    expect(select(results.found.values(), { ...all, sort: "popularity" })[0]!.id).toBe("0000bbbb-2222");
    expect(select(results.found.values(), { ...all, category: "police" })).toHaveLength(1);
    expect(select(results.found.values(), { ...all, maxSeconds: 1 })).toHaveLength(0);
  });

  it("only links to the sound's own page and flags likely third-party material", () => {
    expect(toCandidate(row({ permalink: "javascript:alert(1)" }))!.page).toBe("");
    expect(toCandidate(row({ title: "Hera Pheri dialogue" }))!.risks).toContain("film or TV");
    expect(searchUrl("bhau & co")).toContain("query=bhau+%26+co");
  });

  it("exports only what has proof of permission, and bundles only local files that have it", () => {
    const clip = toCandidate(row())!;
    const cleared = {
      status: "cleared" as const, rightsHolder: "A friend", permission: "Written OK for the public game", evidence: "mail.pdf",
      date: "2026-12-31", redistribution: true, localFile: "friend.mp3",
    };
    expect(missing(noRights()).length).toBe(7);
    expect(missing({ ...cleared, redistribution: false })).toEqual(["redistribution allowed"]);
    expect(missing({ ...cleared, localFile: "../secret.mp3" })).toHaveLength(1);
    const out = manifest([{ clip, category: "crash", rights: cleared }, { clip, category: "police", rights: noRights() }], "now");
    expect(out.clips).toHaveLength(1);
    expect(out.clips[0]!.event).toBe("crash");

    const clips: Shipped[] = [];
    const police = { ...out.clips[0]!, category: "police", event: null };
    const result = plan({ clips: [out.clips[0], police, { ...out.clips[0], evidence: "" }] }, clips, (f) => f === "friend.mp3");
    expect(result.copies).toEqual([{ from: "friend.mp3", to: "0000aaaa-1111.mp3" }]);
    expect(result.skipped).toHaveLength(2);
    expect(clips[0]!.recordedBy).toBe("A friend");
  });
});
