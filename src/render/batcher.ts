/**
 * Merges kit modules into square cells with three levels of detail, so distant and off-screen parts of a
 * street cost little. Shadows come from one mesh of plain boxes instead of from the detailed facades.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, Group, LOD, Matrix4, Mesh, MeshBasicMaterial, Quaternion,
  Vector3, type Material, type Object3D,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const CELL = 24;
/** Camera distance to a cell's centre at which each level starts, then where it stops being drawn. */
const DISTANCES = [0, 34, 80, 210] as const;
const LEVELS = 3;
const UP = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

/** At a distance, several materials collapse into one so a cell is a few draw calls. */
const FAR_MATERIALS: Record<string, string>[] = [
  {},
  {
    MAT_Chrome: "MAT_Matte", MAT_LampFront: "MAT_Matte", MAT_PaintedMetal: "MAT_Matte", MAT_Fabric: "MAT_Matte",
  },
  {
    MAT_Chrome: "MAT_Matte", MAT_LampFront: "MAT_Matte", MAT_PaintedMetal: "MAT_Matte", MAT_Fabric: "MAT_Matte",
    MAT_Glass: "MAT_Matte",
  },
];

const NEAR_LEAN: Record<string, string> = { MAT_Chrome: "MAT_PaintedMetal", MAT_LampFront: "MAT_Matte" };

/** What each module throws a shadow with, in its own frame (fronts face -Z): centre and size. */
const CASTERS: Record<string, [number, number, number, number, number, number]> = {
  BLD_Society_Balcony_A: [0, 0.07, -0.46, 2.82, 0.14, 0.92],
  BLD_Market_Grill_A: [0, 2.34, -0.25, 2.1, 0.05, 0.45],
  BLD_Market_Shop_A: [0, 2.46, -0.34, 2.8, 0.05, 0.66],
  BLD_Society_Window_A: [0, 2.35, -0.17, 2.74, 0.07, 0.36],
  BLD_Society_Parapet_A: [0, 0.45, 0.2, 3, 0.9, 0.3],
  BLD_Market_Tank_A: [0, 1.25, 0, 1.2, 1.5, 1.2],
  BLD_Society_Stairroom_A: [0, 1.2, 1.2, 2.4, 2.4, 2.4],
  BLD_Street_Pole_A: [0, 3.7, 0, 0.24, 7.4, 0.24],
  BLD_Street_Board_A: [0, 3, 0, 3.1, 0.62, 0.1],
};

/** A copy with plain float attributes, moved into place; vertex colours are multiplied by `tint`. */
export function place(source: BufferGeometry, matrix: Matrix4, tint: Color | null): BufferGeometry {
  const out = new BufferGeometry();
  const count = source.getAttribute("position").count;
  for (const [name, attribute] of Object.entries(source.attributes)) {
    const size = attribute.itemSize, data = new Float32Array(count * size);
    for (let i = 0; i < count; i++) {
      for (let k = 0; k < size; k++) data[i * size + k] = attribute.getComponent(i, k);
      if (tint && name === "color") {
        data[i * size] = data[i * size]! * tint.r;
        data[i * size + 1] = data[i * size + 1]! * tint.g;
        data[i * size + 2] = data[i * size + 2]! * tint.b;
      }
    }
    out.setAttribute(name, new BufferAttribute(data, size));
  }
  out.setIndex(source.index ? Array.from(source.index.array) : [...Array(count).keys()]);
  return out.applyMatrix4(matrix);
}

/** Draws nothing on screen; only the shadow pass sees it. */
export const casterMaterial = () => new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** One merged, position-only copy of each stand-in, kept until the caster material is disposed. */
const merged = new WeakMap<Material, Map<Object3D, BufferGeometry>>();

function outline(standIn: Object3D, material: Material): BufferGeometry {
  let cache = merged.get(material);
  if (!cache) {
    merged.set(material, (cache = new Map()));
    const owned = cache;
    material.addEventListener("dispose", () => owned.forEach((geometry) => geometry.dispose()));
  }
  let geometry = cache.get(standIn);
  if (!geometry) {
    standIn.updateMatrixWorld(true);
    const undo = standIn.matrixWorld.clone().invert(), parts: BufferGeometry[] = [];
    standIn.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const copy = place(node.geometry, undo.clone().multiply(node.matrixWorld), null);
      for (const name of Object.keys(copy.attributes)) if (name !== "position") copy.deleteAttribute(name);
      parts.push(copy);
    });
    cache.set(standIn, (geometry = mergeGeometries(parts)!));
    parts.forEach((part) => part.dispose());
  }
  return geometry;
}

/** Away from the camera nothing moves separately: one mesh per material, shared by every copy. */
const flattened = new WeakMap<Material, Map<string, Mesh[]>>();

export function flatten(holder: Object3D, key: string, owner: Material): void {
  let cache = flattened.get(owner);
  if (!cache) {
    flattened.set(owner, (cache = new Map()));
    const owned = cache;
    owner.addEventListener("dispose", () => owned.forEach((meshes) => meshes.forEach((mesh) => mesh.geometry.dispose())));
  }
  let meshes = cache.get(key);
  if (!meshes) {
    holder.updateMatrixWorld(true);
    const undo = holder.matrixWorld.clone().invert(), byMaterial = new Map<Material, BufferGeometry[]>();
    holder.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const material = node.material as Material;
      let parts = byMaterial.get(material);
      if (!parts) byMaterial.set(material, (parts = []));
      parts.push(place(node.geometry, undo.clone().multiply(node.matrixWorld), null));
    });
    meshes = [...byMaterial].map(([material, parts]) => {
      for (const part of parts) {
        for (const name of Object.keys(part.attributes)) {
          if (!parts.every((other) => name in other.attributes)) part.deleteAttribute(name);
        }
      }
      const mesh = new Mesh(mergeGeometries(parts)!, material);
      parts.forEach((part) => part.dispose());
      mesh.receiveShadow = true;
      return mesh;
    });
    cache.set(key, meshes);
  }
  holder.clear();
  holder.add(...meshes.map((mesh) => mesh.clone()));
}

/** Makes `object` throw its shadow with a cheaper stand-in, which must share its frame. One draw call. */
export function addShadowStandIn(object: Object3D, standIn: Object3D, material: Material): void {
  object.traverse((node) => {
    if (node instanceof Mesh) node.castShadow = false;
  });
  const mesh = new Mesh(outline(standIn, material), material);
  mesh.position.copy(standIn.position);
  mesh.quaternion.copy(standIn.quaternion);
  mesh.castShadow = true;
  object.add(mesh);
}

interface Batch { cell: string; level: number; material: Material; parts: BufferGeometry[] }

export class Batcher {
  private readonly batches = new Map<string, Batch>();
  private readonly cells = new Map<string, Vector3>();
  private readonly casters: BufferGeometry[] = [];
  private readonly materials = new Map<string, Material>();
  private readonly box = new BoxGeometry(1, 1, 1);
  /** Far-material table per level. */
  private remap = FAR_MATERIALS;

  /** `lean` also merges near chrome and lamp glass, for screens where the draw calls matter more. */
  constructor(private readonly kit: Object3D, lean = false) {
    if (lean) this.remap = [NEAR_LEAN, FAR_MATERIALS[1]!, FAR_MATERIALS[2]!];
    kit.updateMatrixWorld(true);
    kit.traverse((node) => {
      if (node instanceof Mesh) {
        const material = node.material as Material;
        this.materials.set(material.name, material);
      }
    });
  }

  material(name: string): Material | undefined {
    return this.materials.get(name);
  }

  /** Puts a mesh into the batch for its cell, at one level or, with `level` -1, at every level. */
  add(geometry: BufferGeometry, material: Material, x: number, z: number, level = -1): void {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL), cell = `${i},${j}`;
    if (!this.cells.has(cell)) this.cells.set(cell, new Vector3((i + 0.5) * CELL, 0, (j + 0.5) * CELL));
    for (let l = 0; l < LEVELS; l++) {
      if (level >= 0 && l !== level) continue;
      const mapped = this.materials.get(this.remap[l]![material.name] ?? "") ?? material;
      const key = `${cell}:${l}:${mapped.uuid}`;
      let batch = this.batches.get(key);
      if (!batch) this.batches.set(key, (batch = { cell, level: l, material: mapped, parts: [] }));
      batch.parts.push(level < 0 && l < LEVELS - 1 ? geometry.clone() : geometry);
    }
  }

  /** Adds one kit module. Returns false when the kit doesn't have it. */
  module(name: string, position: Vector3, yaw: number, tint: Color | null = null): boolean {
    const target = new Matrix4().compose(position, new Quaternion().setFromAxisAngle(UP, yaw), ONE);
    let found = false;
    for (let level = 0; level < LEVELS; level++) {
      // A level with no node means the piece has nothing big enough to see from there.
      const node = this.kit.getObjectByName(level ? `${name}_LOD${level}` : name);
      if (!node) continue;
      found = true;
      const undo = node.matrixWorld.clone().invert();
      node.traverse((child) => {
        if (!(child instanceof Mesh)) return;
        const material = child.material as Material;
        const matrix = target.clone().multiply(undo.clone().multiply(child.matrixWorld));
        this.add(place(child.geometry, matrix, material.name === "MAT_Plaster" ? tint : null), material,
          position.x, position.z, level);
      });
    }
    const caster = CASTERS[name] ?? (name.startsWith("BLD_Sign_") ? [0, 0, -0.1, 2.9, 0.46, 0.1] as const : null);
    if (found && caster) {
      const [x, y, z, w, h, d] = caster;
      this.caster(new Matrix4().makeScale(w, h, d).setPosition(x, y, z).premultiply(target));
    }
    return found;
  }

  /** A unit box, transformed by `matrix`, that only casts shadow. */
  caster(matrix: Matrix4): void {
    this.casters.push(this.box.clone().applyMatrix4(matrix));
  }

  finish(lodScale: number): { group: Group; dispose(): void } {
    const group = new Group();
    const owned: { dispose(): void }[] = [this.box];
    const lods = new Map<string, Group[]>();
    for (const [cell, centre] of this.cells) {
      const lod = new LOD();
      lod.position.copy(centre);
      const levels = [new Group(), new Group(), new Group()];
      levels.forEach((level, i) => lod.addLevel(level, DISTANCES[i]! * lodScale, 0.05));
      lod.addLevel(new Group(), DISTANCES[LEVELS]);
      lods.set(cell, levels);
      group.add(lod);
    }
    for (const { cell, level, material, parts } of this.batches.values()) {
      // Merging needs matching attributes: keep only the ones every part has.
      for (const part of parts) {
        for (const key of Object.keys(part.attributes)) {
          if (!parts.every((other) => key in other.attributes)) part.deleteAttribute(key);
        }
      }
      const geometry = mergeGeometries(parts);
      parts.forEach((part) => part.dispose());
      if (!geometry) throw new Error(`Could not merge ${material.name}`);
      const centre = this.cells.get(cell)!;
      geometry.translate(-centre.x, 0, -centre.z);
      const mesh = new Mesh(geometry, material);
      mesh.receiveShadow = true;
      lods.get(cell)![level]!.add(mesh);
      owned.push(geometry);
    }
    if (this.casters.length) {
      const geometry = mergeGeometries(this.casters)!;
      this.casters.forEach((part) => part.dispose());
      const material = casterMaterial();
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      group.add(mesh);
      owned.push(geometry, material);
    }
    return { group, dispose: () => owned.forEach((item) => item.dispose()) };
  }
}
