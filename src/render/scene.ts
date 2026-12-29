import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog,
  GridHelper, Group, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, Quaternion, Scene, Vector3,
  WebGLRenderer, type Camera,
} from "three";
import { lerp } from "../core/math";
import type { VehicleConfig, VehicleState } from "../vehicle/types";
import { OVAL, PAD_HALF, type TrackPiece } from "../world/testTrack";

const COLOURS: Record<TrackPiece["kind"], number> = {
  ground: 0x4a4f57, wall: 0xb8b2a6, post: 0xff7a1a, ramp: 0x8c8f99, strip: 0x8a6a43, bump: 0xe8c547,
};

/** The car's pose at one tick. Rendering blends the last two. */
export interface Snapshot {
  position: Vector3;
  rotation: Quaternion;
  wheels: { compression: number; steer: number; spin: number }[];
}

export const createSnapshot = (): Snapshot => ({
  position: new Vector3(),
  rotation: new Quaternion(),
  wheels: [0, 1, 2, 3].map(() => ({ compression: 0, steer: 0, spin: 0 })),
});

export function capture(out: Snapshot, state: VehicleState): void {
  out.position.copy(state.position);
  out.rotation.set(state.rotation.x, state.rotation.y, state.rotation.z, state.rotation.w);
  state.wheels.forEach((w, i) => {
    const wheel = out.wheels[i]!;
    wheel.compression = w.compression;
    wheel.steer = w.steer;
    wheel.spin = w.spin;
  });
}

export class GameScene {
  readonly renderer = new WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  private scene = new Scene();
  private sun = new DirectionalLight(0xfff0d8, 2.4);
  private car = new Group();
  private wheels: { hub: Group; tyre: Group }[] = [];
  private disposables: { dispose(): void }[] = [];
  /** Interpolated pose of the car in the current frame. */
  readonly position = new Vector3();
  readonly rotation = new Quaternion();

  constructor(container: HTMLElement, track: TrackPiece[], private config: VehicleConfig) {
    const renderer = this.renderer;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.ariaLabel = "Test track";
    container.append(renderer.domElement);

    this.scene.background = new Color(0x9fc4e8);
    this.scene.fog = new Fog(0x9fc4e8, 120, 420);
    this.scene.add(new HemisphereLight(0xcfe4ff, 0x55504a, 1.4));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -18;
    cam.right = cam.top = 18;
    cam.far = 200;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    this.addTrackMeshes(track);
    this.addMarkings();
    this.buildCar();
  }

  private material(colour: number, roughness = 0.85): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ color: colour, roughness });
    this.disposables.push(material);
    return material;
  }

  private mesh(geometry: BufferGeometry, material: MeshStandardMaterial, parent: Group | Scene = this.scene): Mesh {
    this.disposables.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private addTrackMeshes(track: TrackPiece[]): void {
    const materials = new Map<TrackPiece["kind"], MeshStandardMaterial>();
    for (const piece of track) {
      let material = materials.get(piece.kind);
      if (!material) materials.set(piece.kind, (material = this.material(COLOURS[piece.kind])));
      const geometry = piece.shape === "box"
        ? new BoxGeometry(piece.half.x * 2, piece.half.y * 2, piece.half.z * 2)
        : new CylinderGeometry(piece.radius, piece.radius, piece.halfHeight * 2, 20);
      const mesh = this.mesh(geometry, material);
      mesh.position.copy(piece.center);
      mesh.quaternion.set(piece.rotation.x, piece.rotation.y, piece.rotation.z, piece.rotation.w);
      if (piece.kind === "ground") mesh.castShadow = false;
    }
  }

  /** Painted lines only: a grid for a sense of speed, and the oval's two edges. */
  private addMarkings(): void {
    const grid = new GridHelper(PAD_HALF * 2, 30, 0x6a707a, 0x5a6069);
    grid.position.y = 0.006;
    this.scene.add(grid);
    this.disposables.push(grid.geometry, grid.material);

    const paint = this.material(0xf1f1ea);
    paint.side = DoubleSide;
    for (const radius of [OVAL.radius - OVAL.width / 2, OVAL.radius + OVAL.width / 2]) {
      const outline: [number, number][] = [];
      for (let end = 0; end < 2; end++) {
        for (let i = 0; i <= 32; i++) {
          const a = -Math.PI / 2 + end * Math.PI + (i / 32) * Math.PI;
          outline.push([(end === 0 ? 1 : -1) * OVAL.halfStraight + Math.cos(a), Math.sin(a)]);
        }
      }
      const points: number[] = [];
      const at = (i: number, r: number): [number, number, number] => {
        const [x, z] = outline[i % outline.length]!;
        const centre = i % outline.length <= 32 ? OVAL.halfStraight : -OVAL.halfStraight;
        return [centre + (x - centre) * r, 0.012, z * r];
      };
      for (let i = 0; i < outline.length; i++) {
        const a = at(i, radius - 0.12), b = at(i, radius + 0.12);
        const c = at(i + 1, radius - 0.12), d = at(i + 1, radius + 0.12);
        points.push(...a, ...b, ...c, ...b, ...d, ...c);
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
      geometry.computeVertexNormals();
      this.mesh(geometry, paint).castShadow = false;
    }
  }

  /** A plain box car. Real models come in Phase 3. */
  private buildCar(): void {
    const b = this.config.body;
    const paint = this.material(0xd93a2b, 0.45);
    const glass = this.material(0x1c2733, 0.2);
    const tyre = this.material(0x0b0c0d);
    const rim = this.material(0xc9ccd1, 0.35);
    const lamp = this.material(0xfff6c8, 0.3);
    const tail = this.material(0x8a0d0d, 0.3);

    // Drawn a little narrower and higher than the collider so the wheels can be seen.
    const lower = this.mesh(new BoxGeometry(b.width * 0.86, b.height * 0.48, b.length), paint, this.car);
    lower.position.y = b.clearance + b.height * 0.31;
    const cabin = this.mesh(new BoxGeometry(b.width * 0.8, b.height * 0.45, b.length * 0.5), glass, this.car);
    cabin.position.set(0, b.clearance + b.height * 0.775, 0.25);
    const roof = this.mesh(new BoxGeometry(b.width * 0.82, 0.06, b.length * 0.42), paint, this.car);
    roof.position.set(0, b.clearance + b.height + 0.01, 0.3);
    for (const side of [-1, 1]) {
      const head = this.mesh(new BoxGeometry(0.28, 0.12, 0.04), lamp, this.car);
      head.position.set(side * 0.45, b.clearance + 0.38, -b.length / 2 - 0.01);
      const rear = this.mesh(new BoxGeometry(0.22, 0.14, 0.04), tail, this.car);
      rear.position.set(side * 0.5, b.clearance + 0.38, b.length / 2 + 0.01);
    }

    const radius = this.config.wheels.radius;
    const tyreShape = new CylinderGeometry(radius, radius, 0.2, 18).rotateZ(Math.PI / 2);
    const rimShape = new BoxGeometry(0.19, radius * 1.2, 0.07);
    for (let i = 0; i < 4; i++) {
      const hub = new Group();
      const spinning = new Group();
      this.mesh(tyreShape, tyre, spinning);
      this.mesh(rimShape, rim, spinning);
      hub.add(spinning);
      this.car.add(hub);
      this.wheels.push({ hub, tyre: spinning });
    }
    this.scene.add(this.car);
  }

  resize(width: number, height: number): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(width, height);
  }

  /** Blend two ticks and move the car there. */
  update(previous: Snapshot, current: Snapshot, alpha: number): void {
    this.position.lerpVectors(previous.position, current.position, alpha);
    this.rotation.slerpQuaternions(previous.rotation, current.rotation, alpha);
    this.car.position.copy(this.position);
    this.car.quaternion.copy(this.rotation);

    const c = this.config;
    const sag = (c.body.mass * 9.81) / 4 / c.suspension.spring;
    this.wheels.forEach((wheel, i) => {
      const a = previous.wheels[i]!, b = current.wheels[i]!;
      wheel.hub.position.set(
        ((i % 2 === 0 ? -1 : 1) * c.wheels.track) / 2,
        c.wheels.radius - sag + lerp(a.compression, b.compression, alpha),
        ((i < 2 ? -1 : 1) * c.wheels.wheelbase) / 2,
      );
      wheel.hub.rotation.y = -lerp(a.steer, b.steer, alpha);
      wheel.tyre.rotation.x = -lerp(a.spin, b.spin, alpha);
    });

    this.sun.position.set(this.position.x + 30, 60, this.position.z + 20);
    this.sun.target.position.copy(this.position);
  }

  render(camera: Camera): void {
    this.renderer.render(this.scene, camera);
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
