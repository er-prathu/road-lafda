/** Many copies of one prop with three levels of detail, one draw call per level and material. */
import { Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type Object3D } from "three";

export interface Placement { x: number; y: number; z: number; yaw: number; scale: number; colour?: number }

const UP = new Vector3(0, 1, 0);

export function instancedLod(
  root: Object3D, base: string, placements: Placement[], distances: [number, number, number], tinted: string,
): { group: Group; update(x: number, z: number): void; dispose(): void } {
  const group = new Group();
  const matrices = placements.map((p) => new Matrix4().compose(
    new Vector3(p.x, p.y, p.z), new Quaternion().setFromAxisAngle(UP, p.yaw), new Vector3(p.scale, p.scale, p.scale)));
  const colour = new Color();
  const levels = [0, 1, 2].map((level) => {
    const meshes: InstancedMesh[] = [];
    root.getObjectByName(`${base}_LOD${level}`)?.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const mesh = new InstancedMesh(node.geometry, node.material, placements.length);
      mesh.userData["tint"] = node.material.name === tinted;
      mesh.frustumCulled = false; // instances are spread along the whole street
      mesh.receiveShadow = true;
      mesh.castShadow = false; // shadows come from the simple boxes in the batcher
      meshes.push(mesh);
      group.add(mesh);
    });
    return meshes;
  });
  let lastX = Infinity, lastZ = Infinity;
  const counts = [0, 0, 0];
  const update = (x: number, z: number) => {
    if (Math.abs(x - lastX) < 3 && Math.abs(z - lastZ) < 3) return;
    lastX = x;
    lastZ = z;
    counts[0] = counts[1] = counts[2] = 0;
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i]!;
      const distance = Math.hypot(p.x - x, p.z - z);
      if (distance > distances[2]) continue;
      const level = distance < distances[0] ? 0 : distance < distances[1] ? 1 : 2;
      const slot = counts[level]!++;
      const meshes = levels[level]!;
      for (let k = 0; k < meshes.length; k++) {
        const mesh = meshes[k]!;
        mesh.setMatrixAt(slot, matrices[i]!);
        if (mesh.userData["tint"]) mesh.setColorAt(slot, colour.setHex(p.colour ?? 0xffffff));
      }
    }
    for (let level = 0; level < 3; level++) {
      for (const mesh of levels[level]!) {
        mesh.count = counts[level]!;
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    }
  };
  return { group, update, dispose: () => levels.flat().forEach((mesh) => mesh.dispose()) };
}
