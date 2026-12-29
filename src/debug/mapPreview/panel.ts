import type { Issue, RoadEdge } from "../../world/mapTypes";
import type { MapData } from "./data";
import { COLOURS, ROAD_COLOURS } from "./draw";
import { LAYERS, type LayerId } from "./layers";

/** Build DOM nodes with text content only, so map data can never inject markup. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const km = (m: number) => `${(m / 1000).toFixed(1)} km`;

function rows(entries: [string, string][]): HTMLElement {
  return el("dl", {}, ...entries.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]));
}

function swatch(colour: string, text: string): HTMLElement {
  const chip = el("i");
  chip.style.background = colour;
  return el("span", { className: "swatch" }, chip, text);
}

function link(text: string, href: string): HTMLAnchorElement {
  return el("a", { textContent: text, href, target: "_blank", rel: "noreferrer" });
}

export interface PanelActions {
  toggle(layer: LayerId, on: boolean): void;
  goto(x: number, z: number, scale: number): void;
  fit(): void;
}

export function buildPanel(panel: HTMLElement, data: MapData, on: ReadonlySet<LayerId>, actions: PanelActions) {
  const { region, report } = data;
  const s = report.stats;
  const share = (kind: string, source: string) =>
    `${Math.round((100 * (s.lengthBySourceM[kind]?.[source] ?? 0)) / s.drivableM)}%`;

  const layerList = el("div", { className: "layers" });
  for (const [id, text] of Object.entries(LAYERS) as [LayerId, string][]) {
    const input = el("input", { type: "checkbox", checked: on.has(id), id: `layer-${id}` });
    input.addEventListener("change", () => actions.toggle(id, input.checked));
    layerList.append(el("label", {}, input, text));
  }

  const button = (text: string, run: () => void) => {
    const b = el("button", { type: "button", textContent: text });
    b.addEventListener("click", run);
    return b;
  };

  const issueList = el("ul", { className: "issues" });
  for (const issue of report.issues) issueList.append(issueItem(issue, actions));

  const selection = el("div", { id: "selection" }, el("p", { className: "hint", textContent: "Click a road to inspect it." }));

  panel.replaceChildren(
    el("h1", { textContent: "ROAD LAFDA" }),
    el("p", { className: "tag", textContent: `Map preview · ${region.name}` }),
    el("div", { className: "buttons" },
      button("Whole map", actions.fit),
      button("Station", () => actions.goto(0, 0, 2)),
      button("Start", () => actions.goto(region.start.x, region.start.z, 4)),
    ),
    el("section", {}, el("h2", { textContent: "Layers" }), layerList),
    el("section", {}, el("h2", { textContent: "Selected road" }), selection),
    el("section", {},
      el("h2", { textContent: "Coordinates" }),
      rows([
        ["Station (origin)", `${region.origin.lat.toFixed(6)}, ${region.origin.lon.toFixed(6)}`],
        ["UTM 43N", `${region.origin.easting.toFixed(0)} E, ${region.origin.northing.toFixed(0)} N`],
        ["Start road", `${region.start.road}, ${region.start.distanceToOriginM} m from origin`],
        ["Start heading", `${region.start.headingDeg}°`],
      ]),
      el("p", {}, link("Origin node on OpenStreetMap", `https://www.openstreetmap.org/node/${region.origin.osmNode}`)),
    ),
    el("section", { id: "stats" },
      el("h2", { textContent: "Statistics (2 × 2 km)" }),
      rows([
        ["Drivable road", km(s.drivableM)],
        ["Reachable both ways", `${(s.reachableRatio * 100).toFixed(1)}%`],
        ["One-way", km(s.onewayM)],
        ["On bridges", km(s.bridgeM)],
        ["Junctions", String(s.junctions)],
        ["Dead ends", String(s.deadEnds)],
        ["Separate networks", String(s.separateNetworks)],
        ["Distinct road names", String(s.roadNames)],
        ["Turn restrictions", String(s.turnRestrictions)],
        ["Buildings", String(s.buildingsCore)],
        ["…with known height", String(s.buildingsWithHeight)],
        ["Railway track", km(s.railCoreM)],
        ["Validation", report.passed ? "Passed" : `FAILED: ${report.failures.join("; ")}`],
      ]),
    ),
    el("section", {},
      el("h2", { textContent: "How much is real" }),
      el("p", { textContent: "Road shapes come from OpenStreetMap. Some attributes are filled in:" }),
      rows([
        ["Names tagged in OSM", share("name", "osm")],
        ["Lane counts from OSM", share("lanes", "osm")],
        ["Widths from OSM", share("width", "osm")],
        ["Widths estimated", share("width", "inferred")],
      ]),
    ),
    el("section", {},
      el("h2", { textContent: `Data issues to review (${report.issues.length})` }),
      issueList,
    ),
    el("section", {},
      el("h2", { textContent: "Key" }),
      el("div", { className: "key" },
        ...["trunk", "primary", "secondary", "tertiary", "residential", "service"].map((k) => swatch(ROAD_COLOURS[k]!, k)),
        swatch(COLOURS.unreachable, "not reachable both ways"),
        swatch(COLOURS.private, "private"),
        swatch(COLOURS.rail, "railway"),
        swatch(COLOURS.start, "start position"),
        swatch(COLOURS.origin, "station origin"),
      ),
      el("p", {}, "Data ", link(region.attribution, "https://www.openstreetmap.org/copyright"),
        `, ODbL. OSM data as of ${region.osmDataTimestamp.slice(0, 10)}.`),
    ),
  );

  return {
    showRoad(edge: RoadEdge | null) {
      if (!edge) {
        selection.replaceChildren(el("p", { className: "hint", textContent: "Click a road to inspect it." }));
        return;
      }
      const source = data.provenance.edges[edge.id]!;
      selection.replaceChildren(
        rows([
          ["Name", edge.name ?? "Unnamed in OSM"],
          ["Class", edge.class],
          ["Width", `${edge.width} m (${source.width})`],
          ["Lanes", `${edge.lanes} (${source.lanes})`],
          ["One-way", `${edge.oneway ? "Yes" : "No"} (${source.oneway})`],
          ["Level", edge.level > 0 ? "Bridge / flyover" : edge.level < 0 ? "Underpass" : "Ground"],
          ["Segment length", `${edge.length.toFixed(0)} m`],
          ["Connected", edge.main ? "Reachable both ways" : "NOT reachable both ways"],
        ]),
        el("p", {}, link(`OSM way ${edge.way}`, `https://www.openstreetmap.org/way/${edge.way}`)),
      );
      selection.scrollIntoView({ block: "nearest" });
    },
  };
}

function issueItem(issue: Issue, actions: PanelActions): HTMLElement {
  const show = el("button", { type: "button", textContent: issue.text });
  show.addEventListener("click", () => {
    actions.toggle("issues", true);
    const box = document.querySelector<HTMLInputElement>("#layer-issues");
    if (box) box.checked = true;
    actions.goto(issue.at[0], issue.at[1], 6);
  });
  return el("li", {}, show,
    link("OSM", `https://www.openstreetmap.org/?mlat=${issue.lat}&mlon=${issue.lon}#map=19/${issue.lat}/${issue.lon}`));
}
