/** Procedural placeholder hatchback, nose toward -Z. Original work; real models come in Phase 3. */
import {
  BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape, type BufferGeometry,
} from "three";
import type { VehicleConfig, VehicleState, Zone } from "../vehicle/types";

export function buildCar(config: VehicleConfig) {
  const b = config.body;
  const car = new Group();
  const disposables: { dispose(): void }[] = [];
  const material = (colour: number, roughness = 0.6, emissive = 0x000000) => {
    const m = new MeshStandardMaterial({ color: colour, roughness, emissive });
    disposables.push(m);
    return m;
  };
  const mesh = (geometry: BufferGeometry, m: MeshStandardMaterial, parent: Group = car) => {
    disposables.push(geometry);
    const out = new Mesh(geometry, m);
    out.castShadow = out.receiveShadow = true;
    parent.add(out);
    return out;
  };
  /** A side outline (z, height above the sill) pushed out to the given width. */
  const slab = (points: [number, number][], width: number, m: MeshStandardMaterial) => {
    const shape = new Shape();
    points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
    const geometry = new ExtrudeGeometry(shape, {
      depth: width - 0.08, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2,
    });
    geometry.rotateY(-Math.PI / 2).translate((width - 0.08) / 2, b.clearance, 0);
    return mesh(geometry, m);
  };

  const paint = material(0xd93a2b, 0.35);
  const glass = material(0x1c2733, 0.4);
  const trim = material(0x23252a, 0.8);
  const tyre = material(0x0b0c0d, 0.9);
  const rim = material(0xc9ccd1, 0.3);
  const head = material(0xfff6c8, 0.3, 0x55503a);
  const tail = material(0x8a0d0d, 0.3, 0x2a0000);
  const half = b.length / 2;

  slab([[-half, 0.12], [-half + 0.08, 0.42], [-0.75, 0.55], [half - 0.12, 0.6], [half, 0.45], [half - 0.02, 0.1],
    [-half + 0.1, 0.06]], b.width * 0.86, paint);
  slab([[-0.82, 0.55], [-0.25, 0.98], [0.95, 1.0], [half - 0.2, 0.6]], b.width * 0.8, glass);
  slab([[-0.3, 0.97], [-0.15, 1.05], [0.9, 1.06], [1.05, 0.98]], b.width * 0.82, paint);

  // One bumper per zone, so damage shows where the hit was.
  const panel = (w: number, l: number, x: number, z: number) => {
    const out = mesh(new BoxGeometry(w, 0.2, l), material(0x23252a, 0.8));
    out.position.set(x, b.clearance + 0.18, z);
    return out;
  };
  const zones: Record<Zone, Mesh> = {
    front: panel(b.width * 0.9, 0.14, 0, -half), rear: panel(b.width * 0.9, 0.14, 0, half),
    left: panel(0.06, b.length * 0.45, -b.width * 0.44, 0), right: panel(0.06, b.length * 0.45, b.width * 0.44, 0),
  };
  for (const side of [-1, 1]) {
    mesh(new BoxGeometry(0.26, 0.11, 0.04), head).position.set(side * 0.42, b.clearance + 0.37, -half - 0.01);
    mesh(new BoxGeometry(0.2, 0.15, 0.04), tail).position.set(side * 0.48, b.clearance + 0.44, half + 0.02);
    mesh(new BoxGeometry(0.16, 0.09, 0.07), trim).position.set(side * 0.68, b.clearance + 0.63, -0.55);
  }

  const radius = config.wheels.radius;
  const tyreShape = new CylinderGeometry(radius, radius, 0.2, 20).rotateZ(Math.PI / 2);
  const hubShape = new CylinderGeometry(radius * 0.62, radius * 0.62, 0.21, 14).rotateZ(Math.PI / 2);
  const spokeShape = new BoxGeometry(0.22, radius * 1.05, 0.05);
  const wheels = [0, 1, 2, 3].map(() => {
    const hub = new Group();
    const spinning = new Group();
    mesh(tyreShape, tyre, spinning);
    mesh(hubShape, rim, spinning);
    mesh(spokeShape, trim, spinning);
    hub.add(spinning);
    car.add(hub);
    return { hub, tyre: spinning };
  });

  const shown: Record<Zone, number> = { front: -1, rear: -1, left: -1, right: -1 };
  return {
    car,
    wheels,
    showDamage(damage: VehicleState["damage"]) {
      for (const zone in zones) {
        const z = zone as Zone;
        const stage = damage[z];
        if (stage === shown[z]) continue;
        shown[z] = stage;
        const part = zones[z];
        part.rotation.set(stage * 0.08, stage * 0.06, stage * 0.14);
        (part.material as MeshStandardMaterial).color.setHex([0x23252a, 0x6b5546, 0x9a7b62][stage]!);
      }
    },
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}
