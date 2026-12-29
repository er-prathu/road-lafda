/** Skid marks and dust, drawn from fixed-size pools that are reused oldest first. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Points, PointsMaterial,
  type Scene, type Vector3,
} from "three";

const MARKS = 600;
const PUFFS = 120;

export function createEffects(scene: Scene) {
  const markPositions = new Float32Array(MARKS * 18);
  const markAttribute = new BufferAttribute(markPositions, 3).setUsage(DynamicDrawUsage);
  const markGeometry = new BufferGeometry();
  markGeometry.setAttribute("position", markAttribute);
  const markMaterial = new MeshBasicMaterial({
    color: 0x101010, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide,
  });
  const marks = new Mesh(markGeometry, markMaterial);
  marks.frustumCulled = false;

  const puffPositions = new Float32Array(PUFFS * 3).fill(-100);
  const puffAttribute = new BufferAttribute(puffPositions, 3).setUsage(DynamicDrawUsage);
  const puffGeometry = new BufferGeometry();
  puffGeometry.setAttribute("position", puffAttribute);
  // A soft round sprite, drawn once.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const g = canvas.getContext("2d")!;
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, "#ffffffff");
  fade.addColorStop(1, "#ffffff00");
  g.fillStyle = fade;
  g.fillRect(0, 0, 64, 64);
  const sprite = new CanvasTexture(canvas);
  const puffMaterial = new PointsMaterial({
    color: 0xc9bba6, map: sprite, size: 0.8, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const puffs = new Points(puffGeometry, puffMaterial);
  puffs.frustumCulled = false;
  scene.add(marks, puffs);

  const age = new Float32Array(PUFFS).fill(9);
  const last = [0, 1].map(() => ({ x: 0, y: 0, z: 0, active: false }));
  let nextMark = 0;
  let nextPuff = 0;

  return {
    /** Call each frame for each rear wheel with its ground point. */
    skid(wheel: 0 | 1, at: Vector3, on: boolean): void {
      const from = last[wheel]!;
      const dx = at.x - from.x, dz = at.z - from.z;
      const length = Math.hypot(dx, dz);
      if (on && from.active && length > 0.15 && length < 3) {
        const sx = (-dz / length) * 0.09, sz = (dx / length) * 0.09;
        const o = nextMark * 18, y = at.y + 0.015, y0 = from.y + 0.015, p = markPositions;
        p[o] = from.x + sx; p[o + 1] = y0; p[o + 2] = from.z + sz;
        p[o + 3] = from.x - sx; p[o + 4] = y0; p[o + 5] = from.z - sz;
        p[o + 6] = at.x + sx; p[o + 7] = y; p[o + 8] = at.z + sz;
        p[o + 9] = from.x - sx; p[o + 10] = y0; p[o + 11] = from.z - sz;
        p[o + 12] = at.x - sx; p[o + 13] = y; p[o + 14] = at.z - sz;
        p[o + 15] = at.x + sx; p[o + 16] = y; p[o + 17] = at.z + sz;
        nextMark = (nextMark + 1) % MARKS;
        markAttribute.needsUpdate = true;
      }
      if (!on || !from.active || length > 0.15) {
        from.x = at.x; from.y = at.y; from.z = at.z;
        from.active = on;
      }
    },
    dust(at: Vector3): void {
      puffPositions[nextPuff * 3] = at.x + (Math.random() - 0.5) * 0.4;
      puffPositions[nextPuff * 3 + 1] = at.y + 0.1;
      puffPositions[nextPuff * 3 + 2] = at.z + (Math.random() - 0.5) * 0.4;
      age[nextPuff] = 0;
      nextPuff = (nextPuff + 1) % PUFFS;
    },
    update(dt: number): void {
      for (let i = 0; i < PUFFS; i++) {
        if (age[i]! > 1) continue;
        age[i]! += dt;
        puffPositions[i * 3 + 1] = age[i]! > 1 ? -100 : puffPositions[i * 3 + 1]! + dt * 0.8;
      }
      puffAttribute.needsUpdate = true;
    },
    dispose(): void {
      scene.remove(marks, puffs);
      for (const item of [markGeometry, markMaterial, puffGeometry, puffMaterial, sprite]) item.dispose();
    },
  };
}
