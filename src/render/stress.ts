/** `?stress`: fills the view to the mobile budget for the 15-minute phone test. Not part of the game. */
import {
  CanvasTexture, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TorusKnotGeometry, type Scene,
} from "three";

const MESHES = 220;
const TEXTURES = 32; // 1024 px RGBA with mipmaps is about 5.6 MB each, 180 MB in all

export function addStressScene(scene: Scene): { dispose(): void } {
  const materials = Array.from({ length: TEXTURES }, (_, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1024;
    const g = canvas.getContext("2d")!;
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        g.fillStyle = `hsl(${(i * 47 + (x + y) * 9) % 360} 45% ${(x + y) % 2 ? 62 : 42}%)`;
        g.fillRect(x * 128, y * 128, 128, 128);
      }
    }
    const map = new CanvasTexture(canvas);
    map.wrapS = map.wrapT = RepeatWrapping;
    map.colorSpace = SRGBColorSpace;
    return new MeshStandardMaterial({ map, roughness: 0.8 });
  });
  // 128 x 8 segments is 2,048 triangles.
  const geometry = new TorusKnotGeometry(1.4, 0.4, 128, 8);
  const meshes = Array.from({ length: MESHES }, (_, i) => {
    const mesh = new Mesh(geometry, materials[i % TEXTURES]!);
    const ring = 40 + (i % 5) * 12, angle = (i / MESHES) * Math.PI * 2 * 5;
    mesh.position.set(Math.cos(angle) * ring, 3 + (i % 3) * 3, Math.sin(angle) * ring);
    mesh.frustumCulled = false; // every mesh is drawn every frame
    scene.add(mesh);
    return mesh;
  });
  return {
    dispose() {
      scene.remove(...meshes);
      geometry.dispose();
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
    },
  };
}
