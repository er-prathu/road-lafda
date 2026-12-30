/** A polyline in the ground plane that can be read by distance, without allocating. */
export interface Path { points: number[]; lengths: number[]; total: number }
export interface Sample { x: number; z: number; dx: number; dz: number }

export function makePath(points: number[]): Path {
  const lengths = [0];
  for (let i = 2; i < points.length; i += 2) {
    lengths.push(lengths.at(-1)! + Math.hypot(points[i]! - points[i - 2]!, points[i + 1]! - points[i - 1]!));
  }
  return { points, lengths, total: lengths.at(-1)! };
}

export function sample(path: Path, s: number, out: Sample): Sample {
  const clamped = Math.max(0, Math.min(path.total, s));
  let i = 1;
  while (i < path.lengths.length - 1 && path.lengths[i]! < clamped) i++;
  const a = (i - 1) * 2, start = path.lengths[i - 1]!, length = path.lengths[i]! - start;
  const ax = path.points[a]!, az = path.points[a + 1]!, bx = path.points[a + 2]!, bz = path.points[a + 3]!;
  out.dx = (bx - ax) / length;
  out.dz = (bz - az) / length;
  out.x = ax + out.dx * (clamped - start);
  out.z = az + out.dz * (clamped - start);
  return out;
}

/** Distance along the path of the point nearest to (x, z). */
export function project(path: Path, x: number, z: number): number {
  let best = Infinity, at = 0;
  for (let i = 0; i + 1 < path.lengths.length; i++) {
    const a = i * 2, start = path.lengths[i]!, length = path.lengths[i + 1]! - start;
    const dx = (path.points[a + 2]! - path.points[a]!) / length, dz = (path.points[a + 3]! - path.points[a + 1]!) / length;
    const t = Math.max(0, Math.min(length, (x - path.points[a]!) * dx + (z - path.points[a + 1]!) * dz));
    const d = Math.hypot(x - path.points[a]! - dx * t, z - path.points[a + 1]! - dz * t);
    if (d < best) {
      best = d;
      at = start + t;
    }
  }
  return at;
}
