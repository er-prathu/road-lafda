/**
 * Draws the art-test street from the built kit. Static pieces are merged per material and 50 m segment, so
 * draw calls stay low and off-screen segments are culled; stalls and rickshaws switch levels of detail.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, Group, LOD, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry, QuadraticBezierCurve3, TubeGeometry, Vector3, type Material, type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { STREET } from "../world/street";
import type { Plot } from "../world/streetPlan";
import { loadGlb } from "./assets";
import { addShadowStandIn, Batcher, casterMaterial, place, flatten } from "./batcher";

const FLOOR = 3.1;
const BAY = 3;

/** Soft dark patch that grounds anything standing on the road. */
export function contactShadow(width: number, length: number): { mesh: Mesh; dispose(): void } {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const paint = canvas.getContext("2d")!;
  paint.filter = "blur(14px)";
  paint.fillStyle = "rgba(0,0,0,0.85)";
  paint.fillRect(26, 22, 76, 84);
  const map = new CanvasTexture(canvas);
  const material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.75 });
  const geometry = new PlaneGeometry(width * 1.35, length * 1.2).rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 1;
  return { mesh, dispose: () => [map, material, geometry].forEach((item) => item.dispose()) };
}

const FRONT = new Vector3(), ALONG = new Vector3();

/** The wall material shared by the kit, for the plain block behind each facade. */
export function wallMaterial(kit: Object3D): MeshStandardMaterial | undefined {
  let wall: MeshStandardMaterial | undefined;
  kit.traverse((node) => {
    if (node instanceof Mesh && /MAT_(Plaster|WallCream)/.test((node.material as Material).name)) {
      wall ??= node.material as MeshStandardMaterial;
    }
  });
  return wall;
}

/** One building from the kit: facade bays and floors, shop sign, roof clutter and the block behind. */
export function drawBuilding(batch: Batcher, wall: MeshStandardMaterial, plot: Plot, index: number): void {
  const { x, z, yaw, floors } = plot;
  const tint = new Color(plot.tint);
  // Module fronts are -Z; `FRONT` is where they face, `ALONG` runs across the facade.
  FRONT.set(-Math.sin(yaw), 0, -Math.cos(yaw));
  ALONG.set(Math.cos(yaw), 0, -Math.sin(yaw));
  const count = plot.bays.length, width = count * BAY;
  const at = (along: number, y: number, out = 0) =>
    new Vector3(x + ALONG.x * along + FRONT.x * out, y, z + ALONG.z * along + FRONT.z * out);
  plot.bays.forEach((bay, i) => {
    const s = (i - (count - 1) / 2) * BAY;
    batch.module(bay === "Gate" ? "BLD_Society_Gate_A" : `BLD_Market_${bay}_A`, at(s, 0), yaw, tint);
    for (let floor = 1; floor <= floors; floor++) {
      const pick = (index + floor + i) % 3;
      const upper = pick === 0 ? "BLD_Society_Balcony_A" : pick === 1 ? "BLD_Market_Grill_A" : "BLD_Society_Window_A";
      batch.module(upper, at(s, floor * FLOOR), yaw, tint);
      if ((index + floor * 2 + i) % 4 === 0) batch.module("BLD_Market_Unit_A", at(s - 0.9, floor * FLOOR + 0.2), yaw);
    }
    const top = (floors + 1) * FLOOR;
    batch.module("BLD_Society_Parapet_A", at(s, top), yaw, tint);
    if ((index + i) % 5 === 0) batch.module("BLD_Market_Dish_A", at(s, top + 0.9, -0.5), yaw);
    if ((index + i) % 4 === 1) batch.module("BLD_Market_Tank_A", at(s, top, -1.6), yaw);
    if (i === 0) batch.module("BLD_Market_Pipe_A", at(s - 1.4, FLOOR, 0.02), yaw);
    if ((index + i) % 3 === 0) batch.module("BLD_Market_Wiring_A", at(s, FLOOR), yaw);
    if (bay === "Shutter" && (index + i) % 2 === 0) batch.module("BLD_Market_Poster_A", at(s, 0), yaw);
  });
  // Corner buildings get windows round the side, not a blank slab.
  for (const [end, side] of [[0, -1], [1, 1]] as const) {
    if (!plot.ends?.[end]) continue;
    const turn = Math.atan2(-side * ALONG.x, -side * ALONG.z);
    for (const depth of [-1.45, -4.15]) {
      const wallAt = side * (width / 2 + 0.02);
      batch.module(depth < -2 ? "BLD_Market_Shutter_A" : "BLD_Society_Gate_A", at(wallAt, 0, depth), turn, tint);
      for (let floor = 1; floor <= floors; floor++) {
        batch.module(floor % 2 ? "BLD_Society_Window_A" : "BLD_Market_Grill_A", at(wallAt, floor * FLOOR, depth), turn, tint);
      }
      batch.module("BLD_Society_Parapet_A", at(wallAt, (floors + 1) * FLOOR, depth), turn, tint);
    }
  }
  batch.module(`BLD_Sign_${plot.sign}_A`, at(count % 2 ? 0 : BAY / 2, 2.85), yaw);

  const height = (floors + 1) * FLOOR;
  const core = new BoxGeometry(width - 0.02, height, 5.6);
  const uv = core.getAttribute("uv");
  const sizes = [[5.6, height], [5.6, height], [width, 5.6], [width, 5.6], [width, height], [width, height]] as const;
  for (let i = 0; i < uv.count; i++) {
    const [u, v] = sizes[Math.floor(i / 4)]!;
    uv.setXY(i, uv.getX(i) * u / 3, uv.getY(i) * v / 3);
  }
  if (wall.vertexColors) {
    const colour = new Float32Array(core.getAttribute("position").count * 4);
    for (let i = 0; i < colour.length; i += 4) colour.set([0.72, 0.68, 0.6, 1], i);
    core.setAttribute("color", new BufferAttribute(colour, 4));
  }
  const matrix = new Matrix4().makeRotationY(yaw).setPosition(at(0, height / 2, -3.1));
  batch.caster(new Matrix4().makeScale(width, height, 5.6).premultiply(matrix));
  batch.add(place(core, matrix, wall.vertexColors ? tint : null), wall, x, z);
  core.dispose();
}

/** Overhead wires sagging between consecutive poles on both sides of a north-south road, in one mesh. */
export function wireSpans(poles: number[], poleX: number): { mesh: Mesh; dispose(): void } {
  const spans: BufferGeometry[] = [];
  for (let i = 0; i + 1 < poles.length; i++) {
    for (const side of [-1, 1]) {
      for (const [dx, y, sag] of [[-0.5, 7.15, 0.5], [0.5, 7.15, 0.65], [-0.3, 6.7, 0.8], [0.3, 6.7, 0.55]] as const) {
        const a = new Vector3(side * poleX + dx, y, poles[i]!), b = new Vector3(a.x, y, poles[i + 1]!);
        const middle = a.clone().lerp(b, 0.5).setY(y - sag * 2);
        spans.push(new TubeGeometry(new QuadraticBezierCurve3(a, middle, b), 10, 0.012, 3));
      }
    }
  }
  const geometry = mergeGeometries(spans)!;
  spans.forEach((span) => span.dispose());
  const material = new MeshBasicMaterial({ color: 0x1a1a1c });
  return { mesh: new Mesh(geometry, material), dispose: () => [geometry, material].forEach((item) => item.dispose()) };
}

/** Anything that drops detail with distance, with a cheap shadow and a soft patch under it. */
export function detailed(
  root: Object3D, base: string, wheels: string[], size: [number, number], lodScale: number, standIn: Material,
): { lod: LOD; dispose(): void } {
  const lod = new LOD();
  [0, 25 * lodScale, 70 * lodScale].forEach((distance, level) => {
    const holder = new Group();
    const body = root.getObjectByName(`${base}_LOD${level}`);
    if (body) holder.add(body.clone());
    if (level < 2) for (const wheel of wheels) {
      const found = root.getObjectByName(`${base}_${wheel}`);
      if (found) holder.add(found.clone());
    }
    if (level > 0) flatten(holder, `${base}:${level}`, standIn);
    const cheap = level < 2 ? root.getObjectByName(`${base}_LOD2`) : null;
    if (cheap) addShadowStandIn(holder, cheap, standIn);
    lod.addLevel(holder, distance);
  });
  const shadow = contactShadow(...size);
  shadow.mesh.position.y = 0.015;
  lod.add(shadow.mesh);
  return { lod, dispose: () => shadow.dispose() };
}

export async function buildStreet(lodScale: number): Promise<{ group: Group; dispose(): void }> {
  const [kit, stall, rickshaw] = await Promise.all(["bld-kit", "env-vadapav", "veh-rickshaw"].map(loadGlb));
  const group = new Group();
  const standIn = casterMaterial();
  const owned: { dispose(): void }[] = [kit!, stall!, rickshaw!, standIn];
  const batch = new Batcher(kit!.root);
  const wall = wallMaterial(kit!.root)!;

  for (let z = -STREET.length / 2; z < STREET.length / 2; z += 10) batch.module("BLD_Street_Road_A", new Vector3(0, 0, z + 5), 0);
  const walk = STREET.frontage - STREET.roadHalf;
  for (let z = -STREET.length / 2; z < STREET.length / 2; z += 3) {
    for (const side of [-1, 1]) {
      batch.module("BLD_Street_Footpath_A", new Vector3(side * (STREET.roadHalf + walk / 2), 0, z + 1.5), side * -Math.PI / 2);
    }
  }
  for (const [name, side] of [["left", -1], ["right", 1]] as const) {
    STREET.buildings[name].forEach((building, index) => {
      const z = building.z - (building.bays.length * BAY) / 2;
      drawBuilding(batch, wall, { ...building, x: side * STREET.frontage, z, yaw: side * Math.PI / 2 }, index);
    });
  }
  for (const z of STREET.poles) {
    for (const side of [-1, 1]) batch.module("BLD_Street_Pole_A", new Vector3(side * (STREET.roadHalf + 0.35), 0, z), side * Math.PI / 2);
  }
  const wires = wireSpans(STREET.poles, STREET.roadHalf + 0.35);
  group.add(wires.mesh);
  const built = batch.finish(lodScale);
  group.add(built.group);
  owned.push(wires, built);

  const stand = (root: Object3D, base: string, wheels: string[], x: number, z: number, yaw: number, size: [number, number]) => {
    const item = detailed(root, base, wheels, size, lodScale, standIn);
    item.lod.position.set(x, 0.02, z);
    item.lod.rotation.y = yaw;
    group.add(item.lod);
    owned.push(item);
  };
  for (const s of STREET.stalls) {
    const side = s.side === "left" ? -1 : 1;
    stand(stall!.root, "ENV_VadaPavStall_A", [], side * 5.6, s.z, side * Math.PI / 2, [2, 1.1]);
  }
  for (const r of STREET.rickshaws) {
    stand(rickshaw!.root, "VEH_Rickshaw", ["WheelF", "WheelRL", "WheelRR"], r.x, r.z, r.yaw, [1.4, 2.5]);
  }
  return { group, dispose: () => owned.forEach((item) => item.dispose()) };
}
