import type { Area, Line, RoadEdge } from "../../world/mapTypes";
import type { MapData } from "./data";
import type { LayerId } from "./layers";
import { toScreen, toWorld, type View } from "./view";

export const COLOURS = {
  background: "#14171c",
  building: "#39404c",
  buildingEdge: "#525b69",
  water: "#1d4a6e",
  rail: "#c9a227",
  platform: "#6b5b2a",
  path: "#7d8b6a",
  unreachable: "#ff4d4d",
  private: "#8a8f99",
  junction: "#ffffff",
  start: "#3ee07a",
  origin: "#4fc3ff",
  selected: "#ff5fd2",
} as const;

export const ROAD_COLOURS: Record<string, string> = {
  motorway: "#f26b5b", trunk: "#f58a4b", primary: "#f7a93b", secondary: "#f2cf4a", tertiary: "#e8e27a",
  residential: "#d7dbe2", unclassified: "#d7dbe2", living_street: "#b9c6d8", service: "#8d97a8",
};

export const roadColour = (kind: string) => ROAD_COLOURS[kind.replace("_link", "")] ?? "#d7dbe2";

interface Box {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

interface Shape extends Box {
  path: Path2D;
}

interface Road extends Shape {
  edge: RoadEdge;
}

function bounds(lists: number[][]): Box {
  const box = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity };
  for (const list of lists) {
    for (let i = 0; i < list.length; i += 2) {
      box.minX = Math.min(box.minX, list[i]!);
      box.maxX = Math.max(box.maxX, list[i]!);
      box.minZ = Math.min(box.minZ, list[i + 1]!);
      box.maxZ = Math.max(box.maxZ, list[i + 1]!);
    }
  }
  return box;
}

function trace(path: Path2D, points: number[]): void {
  path.moveTo(points[0]!, points[1]!);
  for (let i = 2; i < points.length; i += 2) path.lineTo(points[i]!, points[i + 1]!);
}

function areaShape(area: Area): Shape {
  const path = new Path2D();
  for (const ring of area.rings) {
    trace(path, ring);
    path.closePath();
  }
  return { path, ...bounds(area.rings) };
}

function lineShape(line: Line | RoadEdge): Shape {
  const path = new Path2D();
  trace(path, line.points);
  return { path, ...bounds([line.points]) };
}

/** Paths are built once; each frame only transforms and culls them. */
export function prepare(data: MapData) {
  const rail = data.features.rail;
  return {
    buildings: data.features.buildings.map(areaShape),
    water: data.features.water.map(areaShape),
    platforms: data.features.platforms.map(areaShape),
    waterways: data.features.waterways.map(lineShape),
    paths: data.features.paths.map(lineShape),
    rail: rail.map((r) => ({ ...lineShape(r), bridge: r.level > 0, construction: r.construction })),
    // Higher levels draw last so flyovers sit on top of the roads they cross.
    roads: data.graph.edges
      .map((edge): Road => ({ edge, ...lineShape(edge) }))
      .sort((a, b) => a.edge.level - b.edge.level || a.edge.width - b.edge.width),
    junctions: junctionPoints(data),
  };
}

export type Prepared = ReturnType<typeof prepare>;

function junctionPoints(data: MapData): [number, number][] {
  const degree = new Map<string, number>();
  for (const edge of data.graph.edges) {
    degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1);
    degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1);
  }
  return [...degree].filter(([, n]) => n >= 3).map(([id]) => data.graph.nodes[id]!);
}

export function draw(
  ctx: CanvasRenderingContext2D, view: View, data: MapData, shapes: Prepared,
  layers: ReadonlySet<LayerId>, selected: RoadEdge | null, pixelRatio: number,
): void {
  const screen = () => ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  const world = () => {
    const s = view.scale * pixelRatio;
    ctx.setTransform(s, 0, 0, s, (view.width / 2 - view.x * view.scale) * pixelRatio,
      (view.height / 2 - view.z * view.scale) * pixelRatio);
  };
  const [minX, minZ] = toWorld(view, 0, 0);
  const [maxX, maxZ] = toWorld(view, view.width, view.height);
  const visible = (b: Box) => b.maxX >= minX && b.minX <= maxX && b.maxZ >= minZ && b.minZ <= maxZ;
  /** A line width given in screen pixels, expressed in world metres. */
  const px = (pixels: number) => pixels / view.scale;

  screen();
  ctx.fillStyle = COLOURS.background;
  ctx.fillRect(0, 0, view.width, view.height);
  world();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  if (layers.has("water")) {
    ctx.fillStyle = COLOURS.water;
    for (const s of shapes.water) if (visible(s)) ctx.fill(s.path, "evenodd");
    ctx.strokeStyle = COLOURS.water;
    ctx.lineWidth = Math.max(6, px(2));
    for (const s of shapes.waterways) if (visible(s)) ctx.stroke(s.path);
  }
  if (layers.has("buildings")) {
    ctx.fillStyle = COLOURS.building;
    ctx.strokeStyle = COLOURS.buildingEdge;
    ctx.lineWidth = px(0.8);
    for (const s of shapes.buildings) {
      if (!visible(s)) continue;
      ctx.fill(s.path, "evenodd");
      if (view.scale > 1) ctx.stroke(s.path);
    }
  }
  if (layers.has("paths")) {
    ctx.strokeStyle = COLOURS.path;
    ctx.lineWidth = Math.max(1.5, px(1));
    ctx.setLineDash([px(4), px(4)]);
    for (const s of shapes.paths) if (visible(s)) ctx.stroke(s.path);
    ctx.setLineDash([]);
  }
  const drawRail = (bridge: boolean) => {
    ctx.strokeStyle = COLOURS.rail;
    ctx.lineWidth = Math.max(1.6, px(1.2));
    for (const s of shapes.rail) {
      if (s.bridge !== bridge || !visible(s)) continue;
      ctx.setLineDash(s.construction ? [px(6), px(6)] : []);
      ctx.stroke(s.path);
    }
    ctx.setLineDash([]);
  };
  if (layers.has("rail")) {
    ctx.fillStyle = COLOURS.platform;
    for (const s of shapes.platforms) if (visible(s)) ctx.fill(s.path, "evenodd");
    drawRail(false);
  }
  if (layers.has("roads")) {
    const check = layers.has("connectivity");
    let level = -Infinity;
    for (const s of shapes.roads) {
      if (!visible(s)) continue;
      const { edge } = s;
      if (edge.level > level) level = edge.level;
      const width = Math.max(edge.width, px(1.5));
      if (edge.level > 0 && view.scale > 0.5) {
        ctx.strokeStyle = "#000";
        ctx.lineWidth = width + px(3);
        ctx.stroke(s.path);
      }
      ctx.strokeStyle = check && !edge.main ? COLOURS.unreachable
        : edge.private ? COLOURS.private : roadColour(edge.class);
      ctx.globalAlpha = edge.level < 0 ? 0.55 : check && edge.main ? 0.5 : 1;
      ctx.lineWidth = check && !edge.main ? Math.max(width, px(3)) : width;
      ctx.stroke(s.path);
      ctx.globalAlpha = 1;
    }
  }
  if (layers.has("rail")) drawRail(true);

  if (selected) {
    ctx.strokeStyle = COLOURS.selected;
    ctx.lineWidth = Math.max(selected.width * 0.5, px(4));
    const path = new Path2D();
    trace(path, selected.points);
    ctx.stroke(path);
  }
  if (layers.has("grid")) {
    const h = data.region.halfSize;
    ctx.strokeStyle = COLOURS.origin;
    ctx.lineWidth = px(1.5);
    ctx.setLineDash([px(10), px(6)]);
    ctx.strokeRect(-h, -h, h * 2, h * 2);
    ctx.setLineDash([]);
  }

  screen();
  const dot = (x: number, z: number, radius: number, colour: string) => {
    const [sx, sy] = toScreen(view, x, z);
    if (sx < -10 || sy < -10 || sx > view.width + 10 || sy > view.height + 10) return;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
  };
  if (layers.has("oneway") && view.scale > 0.8) drawArrows(ctx, view, shapes.roads, visible);
  if (layers.has("junctions")) for (const [x, z] of shapes.junctions) dot(x, z, view.scale > 1 ? 3 : 1.5, COLOURS.junction);
  if (layers.has("signals")) for (const [x, z] of data.features.signals) dot(x, z, 4, "#ff6b6b");

  const taken: Box[] = [];
  const claim = (b: Box) => {
    if (taken.some((o) => b.minX < o.maxX && b.maxX > o.minX && b.minZ < o.maxZ && b.maxZ > o.minZ)) return false;
    taken.push(b);
    return true;
  };
  if (layers.has("places")) drawPlaces(ctx, view, data, claim);
  if (layers.has("names") && view.scale > 0.45) drawNames(ctx, view, shapes.roads, visible, claim);
  if (layers.has("issues")) for (const issue of data.report.issues) dot(issue.at[0], issue.at[1], 5, "#ff2d95");

  drawMarkers(ctx, view, data);
}

/** The longest straight segment of a road, in screen space. */
function longestSegment(view: View, points: number[]) {
  let best = { length: 0, x: 0, y: 0, angle: 0 };
  for (let i = 0; i + 3 < points.length; i += 2) {
    const [ax, ay] = toScreen(view, points[i]!, points[i + 1]!);
    const [bx, by] = toScreen(view, points[i + 2]!, points[i + 3]!);
    const length = Math.hypot(bx - ax, by - ay);
    if (length > best.length) best = { length, x: (ax + bx) / 2, y: (ay + by) / 2, angle: Math.atan2(by - ay, bx - ax) };
  }
  return best;
}

function drawArrows(ctx: CanvasRenderingContext2D, view: View, roads: Road[], visible: (b: Box) => boolean): void {
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1.5;
  for (const road of roads) {
    if (!road.edge.oneway || !visible(road)) continue;
    const s = longestSegment(view, road.edge.points);
    if (s.length < 24) continue;
    const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
    ctx.beginPath();
    ctx.moveTo(s.x - 4 * cos - 4 * -sin, s.y - 4 * sin - 4 * cos);
    ctx.lineTo(s.x + 3 * cos, s.y + 3 * sin);
    ctx.lineTo(s.x - 4 * cos + 4 * -sin, s.y - 4 * sin + 4 * cos);
    ctx.stroke();
  }
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, colour: string): void {
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(10,12,15,0.9)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

function drawNames(
  ctx: CanvasRenderingContext2D, view: View, roads: Road[],
  visible: (b: Box) => boolean, claim: (b: Box) => boolean,
): void {
  ctx.font = "12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const placed = new Map<string, [number, number][]>();
  // Widest roads first, so major names win when space is short.
  for (let i = roads.length - 1; i >= 0; i--) {
    const road = roads[i]!;
    const name = road.edge.name;
    if (!name || !visible(road)) continue;
    const s = longestSegment(view, road.edge.points);
    const width = ctx.measureText(name).width;
    if (s.length < width * 0.6) continue;
    const same = placed.get(name) ?? [];
    if (same.some(([x, y]) => Math.hypot(x - s.x, y - s.y) < 320)) continue;
    const angle = Math.abs(s.angle) > Math.PI / 2 ? s.angle + Math.PI : s.angle;
    const halfW = (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * 12) / 2;
    const halfH = (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * 12) / 2;
    if (!claim({ minX: s.x - halfW, maxX: s.x + halfW, minZ: s.y - halfH, maxZ: s.y + halfH })) continue;
    placed.set(name, [...same, [s.x, s.y]]);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(angle);
    label(ctx, name, 0, 0, "#fff");
    ctx.restore();
  }
}

function drawPlaces(ctx: CanvasRenderingContext2D, view: View, data: MapData, claim: (b: Box) => boolean): void {
  ctx.font = "600 12px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  const rank = (kind: string) => (kind === "station" ? 0 : kind === "bus_station" ? 1 : 2);
  for (const place of [...data.features.places].sort((a, b) => rank(a.kind) - rank(b.kind))) {
    if (view.scale < 0.9 && rank(place.kind) > 1) continue;
    const [x, y] = toScreen(view, place.at[0], place.at[1]);
    if (x < -50 || y < 0 || x > view.width || y > view.height) continue;
    const title = place.kind === "station" ? `${place.name} station` : place.name;
    const text = place.nameMr ? `${title} · ${place.nameMr}` : title;
    if (!claim({ minX: x - 4, maxX: x + 10 + ctx.measureText(text).width, minZ: y - 8, maxZ: y + 8 })) continue;
    ctx.fillStyle = "#8ecbff";
    ctx.fillRect(x - 3, y - 3, 6, 6);
    label(ctx, text, x + 8, y, "#cfe8ff");
  }
}

function drawMarkers(ctx: CanvasRenderingContext2D, view: View, data: MapData): void {
  const [ox, oy] = toScreen(view, 0, 0);
  ctx.strokeStyle = COLOURS.origin;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox, oy, 9, 0, Math.PI * 2);
  ctx.moveTo(ox - 14, oy);
  ctx.lineTo(ox + 14, oy);
  ctx.moveTo(ox, oy - 14);
  ctx.lineTo(ox, oy + 14);
  ctx.stroke();

  const { x, z, headingDeg } = data.region.start;
  const [sx, sy] = toScreen(view, x, z);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate((headingDeg * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, -13);
  ctx.lineTo(8, 9);
  ctx.lineTo(0, 5);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fillStyle = COLOURS.start;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#08130c";
  ctx.stroke();
  ctx.restore();
}
