/**
 * Developer-only discovery over the metadata of sleeping-ai/MemeEffect-382K: search terms, safety filters,
 * categories and licensing records. Pure logic, no DOM. Never imported by the game.
 */
export const DATASET = "sleeping-ai/MemeEffect-382K";
/** The dataset's own licence covers the compilation; it grants nothing over the recordings in it. */
export const DATASET_NOTE =
  "Dataset card: CC BY-NC-ND 4.0, non-commercial and research use. It does not clear any recording for this game.";

export interface Category {
  id: string;
  label: string;
  /** The game reaction this can play on, or null while the game has no such moment. */
  trigger: string | null;
  queries: string[];
  match: RegExp;
}

const category = (id: string, label: string, trigger: string | null, queries: string[], match: string): Category =>
  ({ id, label, trigger, queries, match: new RegExp(`(?:^|[^a-z])(?:${match})`, "i") });

export const CATEGORIES: Category[] = [
  category("crash", "Crash", "crash", ["crash", "accident", "thok diya"], "crash|accident|thok|takkar|dhadak|अपघात|टक्कर"),
  category("nearMiss", "Near miss", "nearMiss", ["bach gaya", "close call"], "bach ?gaya|bach ?gye|bal bal|close call|thodkyat|vachla|वाचला"),
  category("drifting", "Drifting", "perfectDrift", ["drift", "kya baat hai", "swag"], "drift|kya baat|swag|jabardast|कडक"),
  category("overtaking", "Overtaking", null, ["overtake", "side de"], "overtak|side de|side do|hat ja|aage nikal"),
  category("trafficJam", "Traffic jam", null, ["traffic", "jam"], "traffic|jam(?:$|[^a-z])|ट्रॅफिक"),
  category("police", "Police", null, ["police", "challan"], "police|challan|chalan|पोलीस"),
  category("nitro", "Nitro", null, ["speed", "bhaag", "tez"], "nitro|speed|bhaag|bhago|tez |fast"),
  category("wrongDirection", "Wrong direction", null, ["wrong way", "ulta"], "wrong (?:way|side|direction)|ulta|galat rasta"),
  category("missionFailed", "Mission failed", "failed", ["mission failed", "moye moye", "khatam"], "fail|moye|khatam|game over|haar gaya|gaya re"),
  category("missionCompleted", "Mission completed", "success", ["mission passed", "jeet gaya", "shabash"], "passed|complete|success|jeet|shabash|ek number|winner|victory"),
  category("honking", "Excessive honking", "honkBack", ["horn", "honk"], "horn|honk|pom pom|हॉर्न"),
];

export const LANGUAGE_QUERIES = ["hindi meme", "marathi", "hinglish", "indian meme", "desi", "bhai", "bhau"];

const INDIAN = /[ऀ-ॿ]|(?:^|[^a-z])(?:hindi|marathi|hinglish|india|indian|desi|mumbai|pune|bhai|bhau|arey|kya|yaar|nahi|aai)(?:$|[^a-z])/i;
/** The dataset's own explicit flags miss a lot of abuse, so words are checked here too. */
const ABUSE = /abus|gaali|gali de|adult|nsfw|18\+|fuck|shit|bitch|porn|sex|bhench|behen ?ch|bhen ?k|benk?e?lod|madarch|maderch|mc ?bc|chut|lund|lode|lauda|lavd|gaand|gandu|randi|bosd|bsdk|jhaant|zavadya|zhav/i;
const MUSIC = /(?:^|[^a-z])(?:music|song|songs|bgm|ringtone|theme|beat|remix|dj|instrumental|gana|gaana)(?:$|[^a-z])/i;
/** Signs that someone other than the uploader owns it. A warning, never a clearance either way. */
const THIRD_PARTY: [RegExp, string][] = [
  [/movie|film|dialogue|bollywood|series|episode|anime|cartoon|doraemon|shinchan|netflix|hera ?pheri|gangs of/i, "film or TV"],
  [/modi|rahul gandhi|kejriwal|thackeray|salman|shah ?rukh|akshay|amitabh|paresh|rajpal|nana patekar|carryminati|puneet/i, "names a real person"],
  [/youtube|youtuber|reel|tiktok|instagram|tv ?show|news|bigg ?boss|cid/i, "from a video or show"],
];

export interface Candidate {
  id: string;
  title: string;
  description: string;
  tags: string[];
  uploader: string;
  seconds: number;
  plays: number;
  downloads: number;
  likes: number;
  /** The sound's own page, for listening. Empty if the record gave no trustworthy link. */
  page: string;
  categories: string[];
  relevance: number;
  indian: boolean;
  risks: string[];
}

const text = (v: unknown, max = 200): string => (typeof v === "string" ? v.slice(0, max) : "");
const number = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const words = (row: Record<string, unknown>): string =>
  [row["title"], row["description"], ...(Array.isArray(row["tags"]) ? row["tags"] : [])].map((v) => text(v, 500)).join(" | ");

/** Why a record must never be shown, or null. */
export function exclusion(raw: unknown): "music" | "explicit" | "takedown" | null {
  const row = record(raw), all = words(row);
  if (row["dmca"] !== false) return "takedown";
  const flags = Object.values(record(row["textModeration"]));
  if (row["explicit"] !== false || (row["moderationStatus"] !== "ok" && row["moderationStatus"] !== "safe") ||
    flags.some((f) => f !== "ok" && f !== "safe" && f !== null) || ABUSE.test(all)) return "explicit";
  if (/music/i.test(text(row["category"])) || MUSIC.test(all)) return "music";
  return null;
}

export function toCandidate(raw: unknown): Candidate | null {
  const row = record(raw), id = text(row["id"], 64);
  if (!/^[0-9a-f-]{8,64}$/i.test(id)) return null;
  const all = words(row), stats = record(row["stats"]);
  const categories = CATEGORIES.filter((c) => c.match.test(all)).map((c) => c.id);
  const indian = INDIAN.test(all);
  const page = text(row["permalink"], 300);
  const title = text(row["title"]);
  return {
    id, title,
    description: text(row["description"], 300),
    tags: (Array.isArray(row["tags"]) ? row["tags"] : []).slice(0, 12).map((t) => text(t, 40)).filter(Boolean),
    uploader: text(record(row["owner"])["name"], 80),
    seconds: number(record(row["properties"])["duration"]) / 1000,
    plays: number(stats["playedCount"]),
    downloads: number(stats["downloadCount"]),
    likes: number(record(row["social"])["likeCount"]),
    page: page.startsWith("https://tuna.voicemod.net/sound/") ? page : "",
    categories,
    // Indian markers count most; a category match in the title counts extra.
    relevance: (indian ? 3 : 0) + categories.length * 2 + CATEGORIES.filter((c) => c.match.test(title)).length + (/meme/i.test(all) ? 1 : 0),
    indian,
    risks: THIRD_PARTY.filter(([rx]) => rx.test(all)).map(([, label]) => label),
  };
}

export interface Results {
  /** One entry per audio id. */
  found: Map<string, Candidate>;
  excluded: Map<string, string>;
}
export const emptyResults = (): Results => ({ found: new Map(), excluded: new Map() });

export function addRows(into: Results, rows: unknown[]): void {
  for (const entry of rows) {
    const raw = record(entry)["row"] ?? entry;
    const id = text(record(raw)["id"], 64);
    if (!id || into.found.has(id) || into.excluded.has(id)) continue;
    const why = exclusion(raw);
    if (why) into.excluded.set(id, why);
    else {
      const candidate = toCandidate(raw);
      if (candidate) into.found.set(id, candidate);
    }
  }
}

export interface Filters {
  minSeconds: number;
  maxSeconds: number;
  minPlays: number;
  minRelevance: number;
  category: string;
  indianOnly: boolean;
  hideThirdParty: boolean;
  sort: "relevance" | "popularity";
}
export const DEFAULT_FILTERS: Filters = {
  minSeconds: 0.3, maxSeconds: 8, minPlays: 0, minRelevance: 1, category: "", indianOnly: true, hideThirdParty: false, sort: "relevance",
};

export function select(found: Iterable<Candidate>, f: Filters): Candidate[] {
  const out = [...found].filter((c) => c.seconds >= f.minSeconds && c.seconds <= f.maxSeconds && c.plays >= f.minPlays &&
    c.relevance >= f.minRelevance && (!f.category || c.categories.includes(f.category)) && (!f.indianOnly || c.indian) &&
    (!f.hideThirdParty || !c.risks.length));
  const popular = (a: Candidate, b: Candidate) => b.plays - a.plays || b.downloads - a.downloads;
  return out.sort(f.sort === "popularity" ? popular : (a, b) => b.relevance - a.relevance || popular(a, b));
}

export type RightsStatus = "unverified" | "requested" | "cleared" | "rejected";
export interface Rights {
  status: RightsStatus;
  /** Who owns the recording. The uploader is not assumed to. */
  rightsHolder: string;
  /** The licence or the words of the permission. */
  permission: string;
  /** Where the proof is: a link, or a file you keep. */
  evidence: string;
  date: string;
  redistribution: boolean;
  /** File name of your own cleared copy, MP3 or WAV. */
  localFile: string;
}
export const noRights = (): Rights =>
  ({ status: "unverified", rightsHolder: "", permission: "", evidence: "", date: "", redistribution: false, localFile: "" });

export interface Favourite {
  clip: Candidate;
  category: string;
  rights: Rights;
}

/** What still stops a favourite from being approved. Empty means approved. */
export function missing(r: Rights): string[] {
  const out: string[] = [];
  if (r.status !== "cleared") out.push("status is not cleared");
  if (!r.rightsHolder.trim()) out.push("rights holder");
  if (!r.permission.trim()) out.push("licence or permission");
  if (!r.evidence.trim()) out.push("evidence");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(r.date)) out.push("date");
  if (!r.redistribution) out.push("redistribution allowed");
  if (!/^[^\\/:]+\.(mp3|wav)$/i.test(r.localFile)) out.push("local MP3 or WAV file name");
  return out;
}

export function manifest(favourites: Favourite[], now: string) {
  return {
    dataset: DATASET,
    datasetNote: DATASET_NOTE,
    exportedAt: now,
    clips: favourites.filter((f) => !missing(f.rights).length).map((f) => ({
      id: f.clip.id,
      title: f.clip.title,
      page: f.clip.page,
      category: f.category,
      event: CATEGORIES.find((c) => c.id === f.category)?.trigger ?? null,
      seconds: f.clip.seconds,
      file: f.rights.localFile,
      rightsHolder: f.rights.rightsHolder.trim(),
      permission: f.rights.permission.trim(),
      evidence: f.rights.evidence.trim(),
      date: f.rights.date,
      redistribution: true as const,
    })),
  };
}

const SEARCH = "https://datasets-server.huggingface.co/search";
export const searchUrl = (query: string, offset = 0): string =>
  `${SEARCH}?${new URLSearchParams({ dataset: DATASET, config: "default", split: "train", query, offset: String(offset), length: "100" })}`;

/** One page of rows. Waits and retries while the API is busy. */
export async function searchPage(query: string, offset: number, signal: AbortSignal): Promise<{ rows: unknown[]; total: number }> {
  for (let attempt = 0; ; attempt++) {
    let response: Response | null = null;
    try {
      response = await fetch(searchUrl(query, offset), { signal });
    } catch (error) {
      // A refusal without CORS headers reaches a browser as a network error, so it is retried too.
      if (signal.aborted || attempt >= 4) throw error;
    }
    if (response?.ok) {
      const body = record(await response.json());
      return { rows: Array.isArray(body["rows"]) ? body["rows"] : [], total: number(body["num_rows_total"]) };
    }
    if (response && (attempt >= 4 || (response.status !== 429 && response.status < 500))) throw new Error(`HTTP ${response.status}`);
    const wait = Number(response?.headers.get("Retry-After")) || 10 * (attempt + 1);
    await new Promise((done) => setTimeout(done, Math.min(wait, 60) * 1000));
  }
}
