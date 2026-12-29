/** Screen camera for a north-up map. World x is east and world z is south, matching screen axes. */
export interface View {
  x: number;
  z: number;
  /** Pixels per metre. */
  scale: number;
  width: number;
  height: number;
}

export const MIN_SCALE = 0.1;
export const MAX_SCALE = 20;

export const toScreen = (v: View, x: number, z: number): [number, number] => [
  (x - v.x) * v.scale + v.width / 2,
  (z - v.z) * v.scale + v.height / 2,
];

export const toWorld = (v: View, sx: number, sy: number): [number, number] => [
  (sx - v.width / 2) / v.scale + v.x,
  (sy - v.height / 2) / v.scale + v.z,
];

/** Zoom while keeping the world point under (sx, sy) still. */
export function zoomAt(v: View, factor: number, sx: number, sy: number): void {
  const [wx, wz] = toWorld(v, sx, sy);
  v.scale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, v.scale * factor));
  v.x = wx - (sx - v.width / 2) / v.scale;
  v.z = wz - (sy - v.height / 2) / v.scale;
}

export function fit(v: View, halfSize: number): void {
  v.x = 0;
  v.z = 0;
  v.scale = Math.max(MIN_SCALE, Math.min(v.width, v.height) / (halfSize * 2.1));
}
