/** Small vector helpers. Every function writes into `out`, so hot loops never allocate. */
export interface Vec3 { x: number; y: number; z: number }
export interface Quat { x: number; y: number; z: number; w: number }

export const vec3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
export const quat = (): Quat => ({ x: 0, y: 0, z: 0, w: 1 });

export const clamp = (v: number, min: number, max: number) => (v < min ? min : v > max ? max : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const DEG = Math.PI / 180;

export function set(out: Vec3, x: number, y: number, z: number): Vec3 {
  out.x = x;
  out.y = y;
  out.z = z;
  return out;
}
export const copy = (out: Vec3, a: Vec3) => set(out, a.x, a.y, a.z);
export const add = (out: Vec3, a: Vec3, b: Vec3) => set(out, a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (out: Vec3, a: Vec3, b: Vec3) => set(out, a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (out: Vec3, a: Vec3, s: number) => set(out, a.x * s, a.y * s, a.z * s);
export const addScaled = (out: Vec3, a: Vec3, b: Vec3, s: number) =>
  set(out, a.x + b.x * s, a.y + b.y * s, a.z + b.z * s);
export const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (out: Vec3, a: Vec3, b: Vec3) =>
  set(out, a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const length = (a: Vec3) => Math.sqrt(dot(a, a));
export function normalize(out: Vec3, a: Vec3): Vec3 {
  const l = length(a);
  return l > 1e-9 ? scale(out, a, 1 / l) : set(out, 0, 0, 0);
}

/** Rotate v by the unit quaternion q. `out` may be `v`. */
export function rotate(out: Vec3, q: Quat, x: number, y: number, z: number): Vec3 {
  const tx = 2 * (q.y * z - q.z * y);
  const ty = 2 * (q.z * x - q.x * z);
  const tz = 2 * (q.x * y - q.y * x);
  return set(out,
    x + q.w * tx + (q.y * tz - q.z * ty),
    y + q.w * ty + (q.z * tx - q.x * tz),
    z + q.w * tz + (q.x * ty - q.y * tx));
}

/** Rotation about +Y. Positive yaw turns a -Z nose toward -X (left). */
export function quatFromYaw(out: Quat, yaw: number): Quat {
  out.x = 0;
  out.y = Math.sin(yaw / 2);
  out.z = 0;
  out.w = Math.cos(yaw / 2);
  return out;
}
