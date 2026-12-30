/** Draws the living junction from its plan, and moves the rickshaws and the person each frame. */
import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, Vector3, type Object3D,
} from "three";
import type { Pedestrian } from "../traffic/pedestrian";
import type { Traffic } from "../traffic/traffic";
import { ALIVE, PLAN } from "../world/alive";
import { loadGlb } from "./assets";
import { Batcher, casterMaterial } from "./batcher";
import { instancedLod, type Placement } from "./instanced";
import { contactShadow, detailed, drawBuilding, wallMaterial, wireSpans } from "./street";

const UP = new Vector3(0, 1, 0);
const WALK = 8; // morph targets in the person's cycle
const SCOOTER_COLOURS = [0xb3261e, 0x1f4e8c, 0x2b2d31, 0xd8d8d0, 0x1f6b4a, 0x8a1f55];

/** Flat strips along every road, with dashed centre lines and crossings at the junction. */
function roads(asphalt: MeshStandardMaterial, paint: MeshStandardMaterial): { meshes: Mesh[]; geometries: BufferGeometry[] } {
  const surface: number[] = [], uv: number[] = [], marks: number[] = [];
  const quad = (out: number[], x0: number, z0: number, x1: number, z1: number, y: number) => {
    out.push(x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0);
  };
  PLAN.segments.forEach((s, index) => {
    const half = s.road.width / 2;
    // Later roads sit a touch lower, so they pass under earlier ones at a crossing.
    const y = 0.008 - index * 0.002;
    const corner = (along: number, across: number): [number, number] =>
      [s.x + s.dx * along - s.dz * across, s.z + s.dz * along + s.dx * across];
    for (let a = 0; a < s.length; a += 5) {
      const b = Math.min(s.length, a + 5);
      const points = [corner(a, -half), corner(a, half), corner(b, half), corner(a, -half), corner(b, half), corner(b, -half)];
      for (const [x, z] of points) {
        surface.push(x, y, z);
        uv.push(x / 4.2, z / 4.2);
      }
    }
  });
  const main = ALIVE.roads[0]!.width / 2, cross = ALIVE.roads[1]!.width / 2;
  for (let z = -98; z < 98; z += 5) if (Math.abs(z + 1.2) > cross + 4) quad(marks, -0.08, z, 0.08, z + 2.4, 0.012);
  for (let x = -54; x < 54; x += 5) if (Math.abs(x + 1.2) > main + 4) quad(marks, x, -0.08, x + 2.4, 0.08, 0.012);
  for (const x of [-main + 0.2, main - 0.3]) {
    quad(marks, x, -100, x + 0.1, -cross - 3, 0.012);
    quad(marks, x, cross + 3, x + 0.1, 100, 0.012);
  }
  // Zebra crossings on the main road, either side of the junction.
  for (const z of [-cross - 2.6, cross + 0.6]) {
    for (let x = -main + 0.4; x < main - 0.5; x += 1) quad(marks, x, z, x + 0.5, z + 2, 0.013);
  }

  const make = (positions: number[], material: MeshStandardMaterial, uvs: number[] | null, shade: number) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    const count = positions.length / 3;
    geometry.setAttribute("normal", new Float32BufferAttribute(Array.from({ length: count }, () => [0, 1, 0]).flat(), 3));
    geometry.setAttribute("uv", new Float32BufferAttribute(uvs ?? new Array(count * 2).fill(0), 2));
    geometry.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [shade, shade, shade, 1]).flat(), 4));
    const mesh = new Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  };
  const meshes = [make(surface, asphalt, uv, 0.95), make(marks, paint, null, 0.62)];
  return { meshes, geometries: meshes.map((m) => m.geometry) };
}

export interface AliveView {
  group: Group;
  /** `x`, `z` is the player's car; `alpha` blends the last two ticks. */
  update(x: number, z: number, alpha: number): void;
  /** Call once after each simulation tick, before the next. */
  record(): void;
  dispose(): void;
}

export async function buildAlive(lodScale: number, traffic: Traffic, person: Pedestrian): Promise<AliveView> {
  const [kit, stall, rickshaw, props, people] =
    await Promise.all(["bld-kit", "env-vadapav", "veh-rickshaw", "env-props", "env-person"].map(loadGlb));
  const group = new Group();
  const standIn = casterMaterial();
  const owned: { dispose(): void }[] = [kit!, stall!, rickshaw!, props!, people!, standIn];
  const batch = new Batcher(kit!.root);
  const wall = wallMaterial(kit!.root)!;

  PLAN.plots.forEach((plot, index) => drawBuilding(batch, wall, plot, index));
  for (const tile of PLAN.footpaths) batch.module("BLD_Street_Footpath_A", new Vector3(tile.x, 0, tile.z), tile.yaw);
  const poles: number[] = [];
  const poleX = ALIVE.roads[0]!.width / 2 + 0.35;
  for (let z = -91; z <= 91; z += ALIVE.poles.spacing) if (Math.abs(z) > 8) poles.push(z);
  for (const z of poles) {
    for (const side of [-1, 1]) batch.module("BLD_Street_Pole_A", new Vector3(side * poleX, 0, z), side * Math.PI / 2);
  }
  batch.module("BLD_Street_Board_A", new Vector3(ALIVE.board.x, 0, ALIVE.board.z), 0);
  for (const row of ALIVE.scooters) {
    for (let i = 0; i < row.count; i++) {
      batch.caster(new Matrix4().makeRotationY(row.yaw).scale(new Vector3(0.35, 0.8, 1.6))
        .setPosition(row.x + row.dx * i, 0.45, row.z + row.dz * i));
    }
  }
  const wires = wireSpans(poles, poleX);
  group.add(wires.mesh);
  const built = batch.finish(lodScale);
  group.add(built.group);
  owned.push(wires, built);

  const strips = roads(batch.material("MAT_Asphalt") as MeshStandardMaterial, batch.material("MAT_Matte") as MeshStandardMaterial);
  group.add(...strips.meshes);
  owned.push(...strips.geometries);

  // Barricades across the road ends: yellow and black boards.
  const boards = [new MeshStandardMaterial({ color: 0xe0b322, roughness: 0.7 }), new MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.7 })];
  const plank = new BoxGeometry(0.6, 0.5, 0.2);
  owned.push(...boards, plank);
  for (const road of ALIVE.roads) {
    const p = road.points, last = p.length - 2, half = road.width / 2 + road.footpath;
    for (const [x, z, tx, tz] of [[p[0]!, p[1]!, p[2]!, p[3]!], [p[last]!, p[last + 1]!, p[last - 2]!, p[last - 1]!]] as const) {
      const yaw = Math.atan2(tx - x, tz - z), count = Math.floor((half * 2) / 0.6);
      for (let colour = 0; colour < 2; colour++) {
        const mesh = new InstancedMesh(plank, boards[colour]!, count);
        const matrix = new Matrix4(), turn = new Quaternion().setFromAxisAngle(UP, yaw), one = new Vector3(1, 1, 1);
        let n = 0;
        for (let i = colour; i < count; i += 2) {
          const offset = -half + 0.3 + i * 0.6;
          matrix.compose(new Vector3(x + Math.cos(yaw) * offset, 0.8, z - Math.sin(yaw) * offset), turn, one);
          mesh.setMatrixAt(n++, matrix);
        }
        mesh.count = n;
        mesh.computeBoundingSphere();
        group.add(mesh);
        owned.push(mesh);
      }
    }
  }

  for (const s of ALIVE.stalls) {
    const item = detailed(stall!.root, "ENV_VadaPavStall_A", [], [2, 1.1], lodScale, standIn);
    item.lod.position.set(s.x, 0.04, s.z);
    item.lod.rotation.y = Math.sign(s.x) * Math.PI / 2;
    group.add(item.lod);
    owned.push(item);
  }

  const scooters: Placement[] = ALIVE.scooters.flatMap((row, r) => Array.from({ length: row.count }, (_, i) => ({
    x: row.x + row.dx * i, y: 0.04, z: row.z + row.dz * i, yaw: row.yaw, scale: 1,
    colour: SCOOTER_COLOURS[(r * 2 + i) % SCOOTER_COLOURS.length]!,
  })));
  const tree = (list: number[][]) => list.map(([x, z], i) => ({ x: x!, y: 0, z: z!, yaw: i * 2.1,
    // Trees behind the buildings are taller, so their crowns clear the roofs.
    scale: (Math.abs(x!) > 10 && Math.abs(z!) > 14 ? 1.9 : 0.95) + (i % 4) * 0.08 }));
  const far = 220 * lodScale;
  const instanced = [
    instancedLod(props!.root, "ENV_Scooter_A", scooters, [18 * lodScale, 45 * lodScale, 110 * lodScale], "MAT_Paint"),
    instancedLod(props!.root, "ENV_CoconutPalm_A", tree(ALIVE.palms), [35 * lodScale, 80 * lodScale, far], ""),
    instancedLod(props!.root, "ENV_Banyan_A", tree(ALIVE.banyans), [35 * lodScale, 80 * lodScale, far], ""),
  ];
  for (const item of instanced) {
    group.add(item.group);
    owned.push(item);
  }

  // Rickshaws: one detail-switching model each, wheels spinning at the near level.
  const movers = traffic.agents.map(() => {
    const item = detailed(rickshaw!.root, "VEH_Rickshaw", ["WheelF", "WheelRL", "WheelRR"], [1.4, 2.5], lodScale, standIn);
    const wheels = ["WheelF", "WheelRL", "WheelRR"]
      .map((w) => item.lod.levels[0]!.object.getObjectByName(`VEH_Rickshaw_${w}`)).filter((w): w is Object3D => !!w);
    group.add(item.lod);
    owned.push(item);
    return { lod: item.lod, wheels, px: 0, pz: 0, pyaw: 0, x: 0, z: 0, yaw: 0, teleports: -1, spin: 0 };
  });

  // The person: an instanced mesh, so a crowd later is still one draw call per level.
  const body = people!.root.getObjectByName("ENV_Person_A_LOD0") as Mesh;
  const walker = new InstancedMesh(body.geometry, body.material, 1);
  walker.frustumCulled = false;
  group.add(walker);
  owned.push(walker);
  const shade = contactShadow(0.55, 0.55);
  group.add(shade.mesh);
  owned.push(shade);
  const pose = { morphTargetInfluences: new Array<number>(WALK).fill(0) } as Mesh;
  const matrix = new Matrix4(), turn = new Quaternion(), at = new Vector3(), one = new Vector3(1, 1, 1);
  let personX = person.x, personZ = person.z, wasX = person.x, wasZ = person.z;

  const record = () => {
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i]!, a = traffic.agents[i]!;
      const jumped = a.teleports !== m.teleports;
      m.teleports = a.teleports;
      m.px = m.x;
      m.pz = m.z;
      m.pyaw = m.yaw;
      m.x = a.x;
      m.z = a.z;
      m.yaw = Math.atan2(-a.dx, -a.dz);
      if (jumped) [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
      m.spin += a.speed / 60 / 0.2;
      m.lod.visible = a.active;
    }
    wasX = personX;
    wasZ = personZ;
    personX = person.x;
    personZ = person.z;
  };
  record();
  record();

  return {
    group,
    record,
    update(x, z, alpha) {
      for (let i = 0; i < movers.length; i++) {
        const m = movers[i]!;
        const turnBy = Math.atan2(Math.sin(m.yaw - m.pyaw), Math.cos(m.yaw - m.pyaw));
        m.lod.position.set(m.px + (m.x - m.px) * alpha, 0.02, m.pz + (m.z - m.pz) * alpha);
        m.lod.rotation.y = m.pyaw + turnBy * alpha;
        for (let w = 0; w < m.wheels.length; w++) m.wheels[w]!.rotation.x = -m.spin;
      }
      at.set(wasX + (personX - wasX) * alpha, 0.04, wasZ + (personZ - wasZ) * alpha);
      turn.setFromAxisAngle(UP, Math.atan2(-person.dx, -person.dz));
      walker.setMatrixAt(0, matrix.compose(at, turn, one));
      walker.instanceMatrix.needsUpdate = true;
      const influences = pose.morphTargetInfluences!;
      influences.fill(0);
      if (person.walking) {
        const frame = (person.phase / (Math.PI * 2)) * WALK, first = Math.floor(frame) % WALK;
        influences[first] = 1 - (frame - Math.floor(frame));
        influences[(first + 1) % WALK] = frame - Math.floor(frame);
      }
      walker.setMorphAt(0, pose);
      if (walker.morphTexture) walker.morphTexture.needsUpdate = true;
      shade.mesh.position.set(at.x, 0.05, at.z);
      for (let i = 0; i < instanced.length; i++) instanced[i]!.update(x, z);
    },
    dispose: () => owned.forEach((item) => item.dispose()),
  };
}
