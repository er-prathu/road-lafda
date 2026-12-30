/** Loads the GLB files built from Blender, and frees everything they hold. */
import { Group, Mesh, Texture, type Material, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import type { VehicleState, Zone } from "../vehicle/types";
import { addShadowStandIn, casterMaterial } from "./batcher";

export interface CarModel {
  car: Group;
  wheels: { hub: Group; tyre: Group }[];
  showDamage(damage: VehicleState["damage"]): void;
  dispose(): void;
}

export const assetUrl = (name: string) => `${import.meta.env.BASE_URL}assets/models/${name}.glb`;

/** Files built from the same scripts carry the same textures. The first copy is kept and reused. */
const sharedTextures = new Map<string, Texture>();

export async function loadGlb(name: string): Promise<{ root: Group; dispose(): void }> {
  const root = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(assetUrl(name))).scene;
  const owned = new Set<{ dispose(): void }>();
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.castShadow = node.receiveShadow = true;
    owned.add(node.geometry);
    for (const material of [node.material].flat() as Material[]) {
      owned.add(material);
      for (const [slot, value] of Object.entries(material)) {
        if (!(value instanceof Texture)) continue;
        let texture = value;
        if (value.name) {
          const first = sharedTextures.get(value.name);
          if (first) texture = first;
          else sharedTextures.set(value.name, value);
          if (texture !== value) (material as unknown as Record<string, Texture>)[slot] = texture;
        }
        owned.add(texture);
      }
    }
  });
  const dispose = () => {
    owned.forEach((item) => item.dispose());
    for (const [key, texture] of sharedTextures) if (owned.has(texture)) sharedTextures.delete(key);
  };
  return { root, dispose };
}

const ZONES: Record<Zone, string> = { front: "Front", rear: "Rear", left: "Left", right: "Right" };

/** Turns a vehicle file into the parts the scene moves: body, four wheels and damage panels. */
export async function loadCarModel(name: string, prefix: string, light = false): Promise<CarModel> {
  const { root, dispose } = await loadGlb(name);
  const standIn = casterMaterial();
  const part = (suffix: string): Object3D => {
    const found = root.getObjectByName(`${prefix}_${suffix}`);
    if (!found) throw new Error(`${name} has no ${prefix}_${suffix}`);
    return found;
  };
  const car = new Group();
  const body = part(light ? "LOD0M" : "LOD0");
  car.add(body);
  const damageParts = (Object.keys(ZONES) as Zone[]).map((zone) => {
    const stages = [0, 1, 2].map((stage) => part(`${ZONES[zone]}_D${stage}`));
    car.add(...stages);
    return { zone, stages };
  });
  const wheels = ["FL", "FR", "RL", "RR"].map((corner) => {
    const mesh = part(`Wheel${corner}${light ? "M" : ""}`);
    mesh.position.set(0, 0, 0);
    const hub = new Group(), tyre = new Group();
    tyre.add(mesh);
    hub.add(tyre);
    car.add(hub);
    return { hub, tyre };
  });
  const showDamage = (damage: VehicleState["damage"]) => {
    for (const { zone, stages } of damageParts) {
      for (let i = 0; i < stages.length; i++) stages[i]!.visible = i === damage[zone];
    }
  };
  showDamage({ front: 0, rear: 0, left: 0, right: 0 });
  // The shadow comes from the distant-detail body, which also covers the wheels' outline.
  for (const node of [...car.children]) {
    node.traverse((child) => {
      if (child instanceof Mesh) child.castShadow = false;
    });
  }
  addShadowStandIn(car, part("LOD1"), standIn);
  return { car, wheels, showDamage, dispose: () => {
    dispose();
    standIn.dispose();
  } };
}
