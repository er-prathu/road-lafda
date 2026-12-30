/** Estimates of what the scene holds on the GPU. Browsers don't report GPU memory, so this adds up textures. */
import { Mesh, Texture, type Material, type Scene } from "three";

const MIPS = 4 / 3;

/** RGBA8 size of every texture in the scene with mipmaps, plus the shadow map and environment map. */
export function textureMegabytes(scene: Scene, shadowSize: number): number {
  const seen = new Set<Texture>();
  scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    for (const material of [node.material].flat() as Material[]) {
      for (const value of Object.values(material)) if (value instanceof Texture) seen.add(value);
    }
  });
  let bytes = shadowSize * shadowSize * 4;
  for (const texture of seen) {
    const image = texture.image as { width?: number; height?: number } | null;
    if (image?.width && image.height) bytes += image.width * image.height * 4 * (texture.generateMipmaps ? MIPS : 1);
  }
  // Pre-filtered environment: 768 x 1024 at 8 bytes a pixel.
  if (scene.environment) bytes += 768 * 1024 * 8;
  return bytes / (1024 * 1024);
}
