/**
 * Draws the moving traffic and the dogs. Rickshaws and tempos are detail-switching models with turning wheels;
 * cars, buses and scooters are instanced, so any number of one kind costs the same draw calls. Indicator lamps
 * are one more instanced mesh. Vehicles beyond the cull distance are not drawn at all.
 */
import {
  BoxGeometry, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3, type Material,
  type Object3D,
} from "three";
import type { Pedestrian } from "../traffic/pedestrian";
import { KINDS, type Traffic } from "../traffic/traffic";
import { contactShadow, detailed } from "./street";

const UP = new Vector3(0, 1, 0);
const NEAR = 22, MID = 55, CULL = 120; // metres from the player, before the tier's scale
const PAINT = [0xc0392b, 0x2e5fa8, 0xe8e4da, 0x2f3338, 0x8f9499, 0x2d7a57, 0xd98a1f];
const BUS_PAINT = 0xc8452c;
const BLINK = 0.36; // seconds on, then off

/** The instanced meshes of one model, per level. */
function levelsOf(root: Object3D, base: string, count: number, slots: number, group: Group) {
  return Array.from({ length: count }, (_, level) => {
    const meshes: InstancedMesh[] = [];
    const source = root.getObjectByName(`${base}_LOD${level}`);
    if (!source) throw new Error(`Missing ${base}_LOD${level}`);
    source.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const mesh = new InstancedMesh(node.geometry, node.material, slots);
      mesh.userData["tint"] = (node.material as Material).name === "MAT_Paint";
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = level === 0;
      mesh.count = 0;
      group.add(mesh);
      meshes.push(mesh);
    });
    return meshes;
  });
}

export function buildTrafficView(
  models: { rickshaw: Object3D; tempo: Object3D; traffic: Object3D }, traffic: Traffic, dogs: Pedestrian[],
  lodScale: number, standIn: Material,
) {
  const group = new Group();
  const owned: { dispose(): void }[] = [];
  const near = NEAR * lodScale, mid = MID * lodScale, cull = CULL * lodScale;

  const wheeled = [
    { root: models.rickshaw, base: "VEH_Rickshaw", wheels: ["WheelF", "WheelRL", "WheelRR"], size: [1.4, 2.5], radius: 0.2 },
    { root: models.tempo, base: "VEH_Tempo", wheels: ["WheelFL", "WheelFR", "WheelRL", "WheelRR"], size: [1.65, 3.4], radius: 0.26 },
  ] as const;
  const count = traffic.agents.length;
  const instanced = new Map([[2, "VEH_Car_A"], [3, "VEH_Bus_A"], [4, "VEH_ScooterRide_A"]].map(([kind, base]) =>
    [kind as number, levelsOf(models.traffic, base as string, 3, count, group)]));

  const movers = traffic.agents.map((agent, i) => {
    const model = wheeled[agent.kind];
    let lod = null, wheels: Object3D[] = [];
    if (model) {
      const item = detailed(model.root, model.base, [...model.wheels], [model.size[0], model.size[1]], lodScale, standIn);
      wheels = model.wheels
        .map((w) => item.lod.levels[0]!.object.getObjectByName(`${model.base}_${w}`)).filter((w): w is Object3D => !!w);
      group.add(item.lod);
      owned.push(item);
      lod = item.lod;
    }
    const colour = new Color(agent.kind === 3 ? BUS_PAINT : PAINT[i % PAINT.length]!);
    return { lod, wheels, colour, px: 0, pz: 0, pyaw: 0, x: 0, z: 0, yaw: 0, teleports: -1, spin: 0, radius: model?.radius ?? 0.3 };
  });

  // Soft patches under the instanced vehicles and the dogs.
  const patch = contactShadow(1, 1);
  const patches = new InstancedMesh(patch.mesh.geometry, patch.mesh.material, count + dogs.length);
  patches.frustumCulled = false;
  patches.renderOrder = patch.mesh.renderOrder;
  group.add(patches);
  owned.push(patch, patches);

  const lampShape = new BoxGeometry(0.16, 0.14, 0.1), amber = new MeshBasicMaterial({ color: 0xffa51a });
  const lamps = new InstancedMesh(lampShape, amber, count * 4);
  lamps.frustumCulled = false;
  group.add(lamps);
  owned.push(lampShape, amber, lamps);

  const dogLevels = levelsOf(models.traffic, "ENV_Dog_A", 2, Math.max(1, dogs.length), group);
  const trail = dogs.map((d) => ({ x: d.x, z: d.z, px: d.x, pz: d.z }));
  owned.push(...[...instanced.values(), dogLevels].flat(2));

  const matrix = new Matrix4(), turn = new Quaternion(), at = new Vector3(), one = new Vector3(1, 1, 1), size = new Vector3();
  const place = (x: number, y: number, z: number, yaw: number, scale: Vector3) =>
    matrix.compose(at.set(x, y, z), turn.setFromAxisAngle(UP, yaw), scale);
  let clock = 0, ticks = 0;

  const record = () => {
    ticks++;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i]!, a = traffic.agents[i]!;
      const jumped = a.teleports !== m.teleports;
      m.teleports = a.teleports;
      m.px = m.x;
      m.pz = m.z;
      m.pyaw = m.yaw;
      m.x = a.x;
      m.z = a.z;
      // The body angles toward the lane it is sliding into.
      m.yaw = Math.atan2(-a.dx, -a.dz) + Math.atan2(a.sway, Math.max(3, a.speed));
      if (jumped) [m.px, m.pz, m.pyaw] = [m.x, m.z, m.yaw];
      m.spin += a.speed / 60 / m.radius;
    }
    for (let i = 0; i < dogs.length; i++) {
      const t = trail[i]!;
      t.px = t.x;
      t.pz = t.z;
      t.x = dogs[i]!.x;
      t.z = dogs[i]!.z;
    }
  };

  const reset = (levels: InstancedMesh[][]) => {
    for (let level = 0; level < levels.length; level++) {
      for (let k = 0; k < levels[level]!.length; k++) levels[level]![k]!.count = 0;
    }
  };
  const push = (meshes: InstancedMesh[], colour: Color | null) => {
    for (let k = 0; k < meshes.length; k++) {
      const mesh = meshes[k]!, slot = mesh.count++;
      mesh.setMatrixAt(slot, matrix);
      if (colour && mesh.userData["tint"]) mesh.setColorAt(slot, colour);
    }
  };
  const commit = (levels: InstancedMesh[][]) => {
    for (let level = 0; level < levels.length; level++) {
      for (let k = 0; k < levels[level]!.length; k++) {
        const mesh = levels[level]![k]!;
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  };
  record();
  record();

  return {
    group,
    record,
    /** `x`, `z` is the player's car; `alpha` blends the last two ticks. */
    update(x: number, z: number, alpha: number): void {
      clock = (ticks + alpha) / 60;
      const lit = clock % (BLINK * 2) < BLINK;
      instanced.forEach(reset);
      reset(dogLevels);
      let patched = 0, lamped = 0;
      for (let i = 0; i < movers.length; i++) {
        const m = movers[i]!, a = traffic.agents[i]!;
        const px = m.px + (m.x - m.px) * alpha, pz = m.pz + (m.z - m.pz) * alpha;
        const yaw = m.pyaw + Math.atan2(Math.sin(m.yaw - m.pyaw), Math.cos(m.yaw - m.pyaw)) * alpha;
        const distance = Math.hypot(px - x, pz - z);
        const shown = a.active && distance < cull;
        if (m.lod) {
          m.lod.visible = shown;
          m.lod.position.set(px, 0.02, pz);
          m.lod.rotation.y = yaw;
          for (let w = 0; w < m.wheels.length; w++) m.wheels[w]!.rotation.x = -m.spin;
        } else if (shown) {
          place(px, 0.02, pz, yaw, one);
          const level = distance < near ? 0 : distance < mid ? 1 : 2;
          push(instanced.get(a.kind)![level]!, m.colour);
          const kind = KINDS[a.kind]!;
          place(px, 0.03, pz, yaw, size.set(kind.halfWidth * 2.1, 1, kind.halfLength * 2.1));
          patches.setMatrixAt(patched++, matrix);
        }
        if (!shown || a.indicator === 0 || !lit || distance > mid) continue;
        const kind = KINDS[a.kind]!, sin = Math.sin(yaw), cos = Math.cos(yaw);
        // Left of the vehicle is its local -X; its nose is local -Z.
        for (let side = -1; side <= 1; side += 2) {
          if (a.indicator !== 2 && a.indicator !== -side) continue;
          for (let end = -1; end <= 1; end += 2) {
            const lx = side * (kind.halfWidth - 0.06), lz = end * (kind.halfLength - 0.04);
            place(px + lx * cos + lz * sin, a.kind === 3 ? 1.1 : 0.85, pz - lx * sin + lz * cos, yaw, one);
            lamps.setMatrixAt(lamped++, matrix);
          }
        }
      }
      for (let i = 0; i < dogs.length; i++) {
        const d = dogs[i]!, t = trail[i]!;
        const px = t.px + (t.x - t.px) * alpha, pz = t.pz + (t.z - t.pz) * alpha;
        const distance = Math.hypot(px - x, pz - z);
        if (distance > mid) continue;
        const trot = d.walking ? Math.abs(Math.sin(d.phase * 2)) * 0.06 : 0;
        place(px, 0.04 + trot, pz, Math.atan2(-d.dx, -d.dz), one);
        push(dogLevels[distance < near ? 0 : 1]!, null);
        place(px, 0.035, pz, Math.atan2(-d.dx, -d.dz), size.set(0.4, 1, 0.9));
        patches.setMatrixAt(patched++, matrix);
      }
      instanced.forEach(commit);
      commit(dogLevels);
      patches.count = patched;
      patches.instanceMatrix.needsUpdate = true;
      lamps.count = lamped;
      lamps.visible = lamped > 0;
      lamps.instanceMatrix.needsUpdate = true;
    },
    dispose: () => owned.forEach((item) => item.dispose()),
  };
}
