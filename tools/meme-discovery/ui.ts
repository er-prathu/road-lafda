/** The discovery page. Everything from the dataset is untrusted and goes in as text only. */
import {
  addRows, CATEGORIES, DEFAULT_FILTERS, emptyResults, LANGUAGE_QUERIES, manifest, missing, noRights, searchPage, select,
  type Candidate, type Favourite, type Filters, type RightsStatus,
} from "./discover";

const STORE = "roadlafda.memeShortlist.v1";
const SHOWN = 100;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, text = "", className = "") => {
  const out = document.createElement(tag);
  out.textContent = text;
  if (className) out.className = className;
  parent.append(out);
  return out;
};

let results = emptyResults();
let favourites = load();
let running: AbortController | null = null;
const filters: Filters = { ...DEFAULT_FILTERS };

function isFavourite(v: unknown): v is Favourite {
  const f = v as Favourite;
  return !!f?.clip?.id && typeof f.clip.title === "string" && Array.isArray(f.clip.risks) && !!f.rights && typeof f.category === "string";
}
function load(): Favourite[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORE) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isFavourite) : [];
  } catch {
    return [];
  }
}
const save = () => localStorage.setItem(STORE, JSON.stringify(favourites));

function download(name: string, value: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function card(parent: HTMLElement, clip: Candidate): HTMLElement {
  const box = make("article", parent);
  make("h3", box, clip.title || "(untitled)");
  make("div", box, `${clip.seconds.toFixed(1)} s · ${clip.plays} plays · ${clip.downloads} downloads · relevance ${clip.relevance} · ` +
    `uploaded by ${clip.uploader || "unknown"} · ${clip.tags.join(", ")}`, "meta");
  if (clip.risks.length) make("div", box, `Likely not the uploader's to give: ${clip.risks.join(", ")}`, "warn");
  if (clip.page) {
    const link = make("a", box, "Open the sound's page");
    link.href = clip.page;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  return box;
}

function showResults(): void {
  const list = select(results.found.values(), filters);
  const container = $("results");
  container.replaceChildren();
  $("resultCount").textContent = `${list.length}${list.length > SHOWN ? `, first ${SHOWN} shown` : ""}`;
  for (const clip of list.slice(0, SHOWN)) {
    const box = card(container, clip);
    const chosen = favourites.some((f) => f.clip.id === clip.id);
    const button = make("button", make("div", box, "", "row"), chosen ? "In shortlist" : "Add to shortlist");
    button.type = "button";
    button.disabled = chosen;
    button.addEventListener("click", () => {
      favourites.push({ clip, category: filters.category || clip.categories[0] || CATEGORIES[0]!.id, rights: noRights() });
      save();
      showFavourites();
      showResults();
    });
  }
}

function showFavourites(): void {
  const container = $("favourites");
  container.replaceChildren();
  $("favCount").textContent = String(favourites.length);
  for (const favourite of favourites) {
    const box = card(container, favourite.clip);
    const row = make("div", box, "", "row");
    const state = make("div", box, "", "warn");
    const check = () => {
      const left = missing(favourite.rights);
      state.textContent = left.length ? `Not approved. Missing: ${left.join(", ")}.` : "Approved for export.";
      save();
    };
    const field = <E extends HTMLInputElement | HTMLSelectElement>(label: string, control: E, set: (e: E) => void) => {
      const wrap = make("label", row, label);
      wrap.append(control);
      control.addEventListener("change", () => {
        set(control);
        check();
      });
      return control;
    };
    const choice = (options: [string, string][], value: string) => {
      const out = document.createElement("select");
      for (const [id, name] of options) make("option", out, name).value = id;
      out.value = value;
      return out;
    };
    const input = (type: string, value: string) => {
      const out = document.createElement("input");
      out.type = type;
      out.value = value;
      return out;
    };
    field("Gameplay category", choice(CATEGORIES.map((c) => [c.id, c.trigger ? c.label : `${c.label} (no game event yet)`]), favourite.category),
      (e) => (favourite.category = e.value));
    const rights = favourite.rights;
    field("Permission status", choice(["unverified", "requested", "cleared", "rejected"].map((s) => [s, s]), rights.status),
      (e) => (rights.status = e.value as RightsStatus));
    for (const [key, label, type] of [["rightsHolder", "Rights holder", "text"], ["permission", "Licence or permission", "text"],
      ["evidence", "Evidence (link or file)", "text"], ["date", "Date granted", "date"], ["localFile", "Your MP3 or WAV file name", "text"]] as const)
      field(label, input(type, rights[key]), (e) => (rights[key] = e.value));
    const allowed = input("checkbox", "");
    allowed.checked = rights.redistribution;
    field("Redistribution allowed", allowed, (e) => (rights.redistribution = e.checked));
    const remove = make("button", row, "Remove");
    remove.type = "button";
    remove.addEventListener("click", () => {
      favourites = favourites.filter((f) => f !== favourite);
      save();
      showFavourites();
      showResults();
    });
    check();
  }
}

async function search(): Promise<void> {
  const own = $<HTMLInputElement>("query").value.trim();
  const queries = own ? [own] : [...new Set([...LANGUAGE_QUERIES, ...CATEGORIES.flatMap((c) => c.queries)])];
  const pages = Math.min(5, Math.max(1, Number($<HTMLInputElement>("pages").value) || 1));
  const status = $("status");
  running = new AbortController();
  $<HTMLButtonElement>("search").disabled = true;
  $<HTMLButtonElement>("stop").disabled = false;
  results = emptyResults();
  const failed: string[] = [];
  const summary = () => {
    const why = [...results.excluded.values()];
    const count = (k: string) => why.filter((w) => w === k).length;
    return `${results.found.size} unique; excluded ${count("explicit")} explicit, ${count("music")} music, ${count("takedown")} takedown` +
      (failed.length ? `; failed: ${failed.join(", ")}` : "");
  };
  try {
    for (let i = 0; i < queries.length; i++) {
      status.textContent = `Searching "${queries[i]}" (${i + 1}/${queries.length}). ${summary()}`;
      try {
        for (let page = 0; page < pages; page++) {
          const { rows, total } = await searchPage(queries[i]!, page * 100, running.signal);
          addRows(results, rows);
          if ((page + 1) * 100 >= total) break;
        }
      } catch (error) {
        if (running.signal.aborted) throw error;
        failed.push(queries[i]!);
      }
      showResults();
      // Be a polite client of a free API.
      await new Promise((done) => setTimeout(done, 2000));
    }
    status.textContent = `Done. ${summary()}`;
  } catch {
    status.textContent = `Stopped. ${summary()}`;
  }
  running = null;
  $<HTMLButtonElement>("search").disabled = false;
  $<HTMLButtonElement>("stop").disabled = true;
}

const category = $<HTMLSelectElement>("category");
for (const [id, label] of [["", "All"], ...CATEGORIES.map((c) => [c.id, c.label])]) make("option", category, label).value = id!;
for (const key of Object.keys(DEFAULT_FILTERS) as (keyof Filters)[]) {
  const control = $<HTMLInputElement>(key);
  const boolean = typeof DEFAULT_FILTERS[key] === "boolean";
  if (boolean) control.checked = DEFAULT_FILTERS[key] as boolean;
  else control.value = String(DEFAULT_FILTERS[key]);
  control.addEventListener("change", () => {
    const value = boolean ? control.checked : typeof DEFAULT_FILTERS[key] === "number" ? Number(control.value) || 0 : control.value;
    Object.assign(filters, { [key]: value });
    showResults();
  });
}
$("search").addEventListener("click", () => void search());
$("stop").addEventListener("click", () => running?.abort());
$("export").addEventListener("click", () => {
  const out = manifest(favourites, new Date().toISOString());
  if (!out.clips.length) $("status").textContent = "Nothing to export: no shortlisted clip is approved yet.";
  else download("meme-manifest.json", out);
});
$("backup").addEventListener("click", () => download("meme-shortlist.json", favourites));
$<HTMLInputElement>("restore").addEventListener("change", (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  void file?.text().then((body) => {
    try {
      const saved: unknown = JSON.parse(body);
      for (const f of Array.isArray(saved) ? saved.filter(isFavourite) : [])
        if (!favourites.some((x) => x.clip.id === f.clip.id)) favourites.push(f);
      save();
      showFavourites();
      showResults();
    } catch {
      $("status").textContent = "That file is not a shortlist backup.";
    }
  });
});
showFavourites();
showResults();
