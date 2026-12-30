import {
  ACESFilmicToneMapping, BoxGeometry, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog,
  GridHelper, Group, HemisphereLight, Mesh, MeshStandardMaterial, PCFShadowMap, Quaternion, Scene, Vector3, WebGLRenderer,
  type Camera,
} from "three";
import { lerp } from "../core/math";
import type { VehicleConfig, VehicleState } from "../vehicle/types";
import { OVAL, PAD_HALF, type TrackPiece } from "../world/testTrack";
import type { CarModel } from "./assets";
import { environment, HAZE, SUN_COLOUR, SUN_DIRECTION, skyDome } from "./look";
import { contactShadow } from "./street";
import { createEffects } from "./effects";
import type { Tier } from "./quality";
import { addStressScene } from "./stress";

const COLOURS: Record<TrackPiece["kind"], number> = {
  ground: 0x4a4f57, wall: 0xb8b2a6, post: 0xff7a1a, ramp: 0x8c8f99, strip: 0x8a6a43, bump: 0xe8c547, solid: 0, prop: 0,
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
  readonly scene = new Scene();
  private sun = new DirectionalLight(0xfff0d8, 2.4);
  private effects: ReturnType<typeof createEffects>;
  /** Soft patch under the car: grounds it even where the sun shadow is faint or switched off. */
  private contact: ReturnType<typeof contactShadow>;
  private sky: ReturnType<typeof skyDome> | null = null;
  private onStreet = false;
  private readonly sunOffset = new Vector3(30, 60, 20);
  private readonly ground = new Vector3();
  private disposables: { dispose(): void }[] = [];
  /** Interpolated pose of the car in the current frame. */
  readonly position = new Vector3();
  readonly rotation = new Quaternion();

  constructor(
    container: HTMLElement, track: TrackPiece[], private config: VehicleConfig, private tier: Tier, stress: boolean,
    private model: CarModel, street: { group: Group; dispose(): void } | null = null,
  ) {
    const renderer = this.renderer;
    renderer.shadowMap.enabled = tier.shadowSize > 0;
    renderer.shadowMap.type = PCFShadowMap;
    renderer.domElement.ariaLabel = "Test track";
    container.append(renderer.domElement);

    // Paint, glass and chrome need something to reflect.
    const sky = environment(renderer);
    this.scene.environment = sky.texture;
    this.scene.environmentIntensity = street ? 0.55 : 0.35;
    this.disposables.push(sky);
    if (street) {
      renderer.toneMapping = ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      this.sky = skyDome(300);
      this.scene.add(this.sky);
      this.disposables.push(this.sky.geometry, this.sky.material);
      this.scene.fog = new Fog(HAZE, 60, 260);
      this.scene.add(new HemisphereLight(0xc4d8f2, 0x8a7258, 1.25));
      this.sun.color.set(SUN_COLOUR);
      this.sun.intensity = 3.1;
      this.sunOffset.copy(SUN_DIRECTION).multiplyScalar(70);
    } else {
      this.scene.background = new Color(0x9fc4e8);
      this.scene.fog = new Fog(0x9fc4e8, 120, 420);
      this.scene.add(new HemisphereLight(0xcfe4ff, 0x55504a, 1.2));
    }
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(tier.shadowSize || 512);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = street ? -26 : -18;
    cam.right = cam.top = street ? 26 : 18;
    cam.far = 200;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target);

    this.onStreet = !!street;
    this.addTrackMeshes(track);
    if (street) {
      this.scene.add(street.group);
      this.disposables.push(street);
    } else this.addMarkings();
    this.scene.add(this.model.car);
    this.contact = contactShadow(config.body.width, config.body.length);
    this.scene.add(this.contact.mesh);
    this.disposables.push(this.contact);
    this.effects = createEffects(this.scene);
    this.disposables.push(this.model, this.effects);
    if (stress) this.disposables.push(addStressScene(this.scene));
  }

  private material(colour: number, roughness = 0.85): MeshStandardMaterial {
    const material = new MeshStandardMaterial({ color: colour, roughness });
    this.disposables.push(material);
    return material;
  }

  private mesh(geometry: BufferGeometry, material: MeshStandardMaterial): Mesh {
    this.disposables.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
    return mesh;
  }

  private addTrackMeshes(track: TrackPiece[]): void {
    const materials = new Map<TrackPiece["kind"], MeshStandardMaterial>();
    for (const piece of track) {
      if (piece.kind === "solid" || piece.kind === "prop") continue; // physics only
      let material = materials.get(piece.kind);
      if (!material) materials.set(piece.kind, (material = this.material(COLOURS[piece.kind])));
      const geometry = piece.shape === "box"
        ? new BoxGeometry(piece.half.x * 2, piece.half.y * 2, piece.half.z * 2)
        : new CylinderGeometry(piece.radius, piece.radius, piece.halfHeight * 2, 20);
      const mesh = this.mesh(geometry, material);
      mesh.position.copy(piece.center);
      mesh.quaternion.set(piece.rotation.x, piece.rotation.y, piece.rotation.z, piece.rotation.w);
      if (piece.kind === "ground") {
        mesh.castShadow = false;
        if (this.onStreet) mesh.position.y -= 0.03; // under the street's own surfaces, so they don't flicker
      }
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

  resize(width: number, height: number, scale: number): void {
    // The high tier never renders above the screen; phones use a fixed multiple of CSS pixels.
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.tier.pixelRatio) * scale);
    this.renderer.setSize(width, height);
  }

  setShadows(on: boolean): void {
    this.sun.castShadow = on && this.tier.shadowSize > 0;
  }

  /** Damage, skid marks and dust, from the latest tick. */
  react(state: VehicleState, handbrake: boolean, dt: number): void {
    this.model.showDamage(state.damage);
    for (const side of [0, 1] as const) {
      const wheel = state.wheels[2 + side]!;
      const hub = this.model.wheels[2 + side]!.hub;
      this.ground.copy(hub.position);
      this.ground.y -= this.config.wheels.radius;
      this.ground.applyQuaternion(this.rotation).add(this.position);
      const fast = Math.abs(state.speed) > 3;
      const sliding = wheel.contact && fast && (handbrake || Math.abs(wheel.slipAngle) > 0.16);
      this.effects.skid(side, this.ground, sliding);
      if (wheel.contact && fast && (sliding || wheel.surfaceGrip < 0.8)) this.effects.dust(this.ground);
    }
    this.effects.update(dt);
  }

  /** Blend two ticks and move the car there. */
  update(previous: Snapshot, current: Snapshot, alpha: number): void {
    this.position.lerpVectors(previous.position, current.position, alpha);
    this.rotation.slerpQuaternions(previous.rotation, current.rotation, alpha);
    this.model.car.position.copy(this.position);
    this.model.car.quaternion.copy(this.rotation);

    const c = this.config;
    const sag = (c.body.mass * 9.81) / 4 / c.suspension.spring;
    this.model.wheels.forEach((wheel, i) => {
      const a = previous.wheels[i]!, b = current.wheels[i]!;
      wheel.hub.position.set(
        ((i % 2 === 0 ? -1 : 1) * c.wheels.track) / 2,
        c.wheels.radius - sag + lerp(a.compression, b.compression, alpha),
        ((i < 2 ? -1 : 1) * c.wheels.wheelbase) / 2,
      );
      wheel.hub.rotation.y = -lerp(a.steer, b.steer, alpha);
      wheel.tyre.rotation.x = -lerp(a.spin, b.spin, alpha);
    });

    this.sun.position.copy(this.position).add(this.sunOffset);
    this.sun.target.position.copy(this.position);
    this.sky?.position.copy(this.position);
    // Flat on the road under the car, turned with it, gone when it jumps.
    this.ground.set(0, 0, -1).applyQuaternion(this.rotation);
    this.contact.mesh.position.set(this.position.x, 0.04, this.position.z);
    this.contact.mesh.rotation.y = Math.atan2(-this.ground.x, -this.ground.z);
    this.contact.mesh.visible = this.position.y < 0.5;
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
