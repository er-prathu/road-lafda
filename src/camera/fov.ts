const RAD = Math.PI / 180;

/** Widens the vertical field of view on tall screens, so a phone held upright still sees the road. */
export function fitFov(fov: number, aspect: number): number {
  if (aspect >= 1) return fov;
  return Math.min(85, (2 * Math.atan((Math.tan((fov * RAD) / 2) * 0.85) / aspect)) / RAD);
}
