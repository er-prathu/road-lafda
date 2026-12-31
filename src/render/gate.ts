/** Marks the next checkpoint with a ring and a column of light, and the one after it more faintly. */
import { CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry } from "three";
import type { TimeTrial } from "../missions/timeTrial";

export function createGates(trial: TimeTrial) {
  const group = new Group();
  const column = new CylinderGeometry(1, 1, 6, 32, 1, true).translate(0, 3, 0);
  const ring = new RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2);
  const material = (opacity: number) =>
    new MeshBasicMaterial({ color: 0xffb020, transparent: true, opacity, depthWrite: false, side: DoubleSide });
  const materials = [material(0.36), material(0.85), material(0.35)];
  const next = new Group(), after = new Mesh(ring, materials[2]);
  next.add(new Mesh(column, materials[0]), new Mesh(ring, materials[1]));
  group.add(next, after);

  return {
    group,
    update(): void {
      const list = trial.spec.checkpoints;
      group.visible = trial.phase === "countdown" || trial.phase === "running";
      if (!group.visible) return;
      const gate = list[trial.gate]!, following = list[trial.gate + 1];
      next.position.set(gate.x, 0.06, gate.z);
      next.scale.set(gate.r, 1, gate.r);
      after.visible = !!following;
      if (following) {
        after.position.set(following.x, 0.05, following.z);
        after.scale.set(following.r, 1, following.r);
      }
    },
    dispose(): void {
      column.dispose();
      ring.dispose();
      materials.forEach((m) => m.dispose());
    },
  };
}
