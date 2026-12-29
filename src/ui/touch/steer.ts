/** Slider steering: distance from where the thumb landed, with a small dead zone. */
export function sliderSteer(dx: number, range: number): number {
  const dead = range * 0.08;
  const magnitude = Math.min(1, Math.max(0, Math.abs(dx) - dead) / (range - dead));
  return Math.sign(dx) * magnitude;
}
