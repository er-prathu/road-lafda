/** Late-afternoon Panvel light: a warm low sun, hazy sky and an environment map for paint, glass and steel. */
import {
  BackSide, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial, PMREMGenerator, Scene, SphereGeometry, Vector3,
  type Texture, type WebGLRenderer,
} from "three";

export const SUN_COLOUR = 0xffd9a8;
export const SKY_TOP = 0x7fa6d6;
export const HAZE = 0xe8d3b0;
export const GROUND = 0x6b5c4c;
/** Direction towards the sun: low and to one side, so shadows rake across the road. */
export const SUN_DIRECTION = new Vector3(-0.55, 0.62, 0.56).normalize();

/** A sky dome: ground colour below, haze at the horizon, blue above. */
export function skyDome(radius: number): Mesh<SphereGeometry, MeshBasicMaterial> {
  const geometry = new SphereGeometry(radius, 32, 16);
  const position = geometry.getAttribute("position");
  const top = new Color(SKY_TOP), haze = new Color(HAZE), ground = new Color(GROUND), mixed = new Color();
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i) / radius;
    if (h >= 0) mixed.lerpColors(haze, top, Math.min(1, h * 2.2));
    else mixed.lerpColors(haze, ground, Math.min(1, -h * 6));
    colours.push(mixed.r, mixed.g, mixed.b);
  }
  geometry.setAttribute("color", new Float32BufferAttribute(colours, 3));
  const material = new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false });
  return new Mesh(geometry, material);
}

/** Pre-filtered sky for reflections. Built once; dispose it with the scene. */
export function environment(renderer: WebGLRenderer): { texture: Texture; dispose(): void } {
  const scene = new Scene();
  const sky = skyDome(10);
  const sun = new Mesh(new SphereGeometry(0.8, 16, 8), new MeshBasicMaterial({ color: new Color(SUN_COLOUR).multiplyScalar(12) }));
  sun.position.copy(SUN_DIRECTION).multiplyScalar(8);
  scene.add(sky, sun);
  const generator = new PMREMGenerator(renderer);
  const target = generator.fromScene(scene, 0.02);
  generator.dispose();
  for (const mesh of [sky, sun]) {
    mesh.geometry.dispose();
    (mesh.material as MeshBasicMaterial).dispose();
  }
  return { texture: target.texture, dispose: () => target.dispose() };
}
