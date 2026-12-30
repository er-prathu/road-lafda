/** Checks an exported GLB against BLENDER_PIPELINE.md. No dependencies. */

export interface Glb {
  json: {
    nodes?: { name?: string; mesh?: number; translation?: number[]; rotation?: number[]; scale?: number[] }[];
    meshes?: { primitives: { attributes: { POSITION: number; NORMAL?: number }; indices?: number; material?: number }[] }[];
    accessors?: { bufferView: number; byteOffset?: number; count: number; componentType: number; type: string }[];
    bufferViews?: { byteOffset?: number; byteStride?: number; byteLength: number }[];
    materials?: { name?: string }[];
  };
  bin: DataView;
}

export function parseGlb(data: Uint8Array): Glb {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error("Not a GLB file");
  const jsonLength = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(data.subarray(20, 20 + jsonLength))) as Glb["json"];
  const binStart = 20 + jsonLength + 8;
  return { json, bin: new DataView(data.buffer, data.byteOffset + binStart, data.byteLength - binStart) };
}

/** Reads one accessor as rows of numbers. */
function read(glb: Glb, index: number): number[][] {
  const accessor = glb.json.accessors![index]!;
  const view = glb.json.bufferViews![accessor.bufferView]!;
  const width = accessor.type === "VEC3" ? 3 : 1;
  const size = accessor.componentType === 5123 ? 2 : 4;
  const stride = view.byteStride ?? width * size;
  const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
  return Array.from({ length: accessor.count }, (_, i) =>
    Array.from({ length: width }, (_, k) => {
      const at = start + i * stride + k * size;
      if (accessor.componentType === 5126) return glb.bin.getFloat32(at, true);
      return size === 2 ? glb.bin.getUint16(at, true) : glb.bin.getUint32(at, true);
    }));
}

/** Triangles of a mesh, and how many face against their own normals. */
function inspect(glb: Glb, mesh: number): { triangles: number; flipped: number; where: string } {
  let triangles = 0, flipped = 0, where = "";
  for (const primitive of glb.json.meshes![mesh]!.primitives) {
    const positions = read(glb, primitive.attributes.POSITION);
    const normals = primitive.attributes.NORMAL === undefined ? null : read(glb, primitive.attributes.NORMAL);
    const indices = primitive.indices === undefined
      ? positions.map((_, i) => i) : read(glb, primitive.indices).map((row) => row[0]!);
    for (let t = 0; t + 2 < indices.length; t += 3) {
      triangles++;
      if (!normals) continue;
      const [a, b, c] = [0, 1, 2].map((k) => positions[indices[t + k]!]!) as [number[], number[], number[]];
      const u = [0, 1, 2].map((k) => b[k]! - a[k]!), v = [0, 1, 2].map((k) => c[k]! - a[k]!);
      const face = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      let agreement = 0;
      for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) agreement += face[k]! * normals[indices[t + j]!]![k]!;
      if (agreement < -1e-9 && !flipped++) where = a.map((value) => value.toFixed(2)).join(", ");
    }
  }
  return { triangles, flipped, where };
}

export interface Rules {
  /** Name without the LOD suffix, e.g. VEH_Hatchback. Empty for a module kit. */
  base: string;
  budget: [number, number, number];
  materials: number;
  /** Hub positions in glTF axes (nose -Z), keyed by node suffix, e.g. WheelFL. */
  wheels?: Record<string, [number, number, number]>;
  collision?: boolean;
}

export interface Result { problems: string[]; triangles: number[] }

export function validate(glb: Glb, rules: Rules): Result {
  const problems: string[] = [];
  const nodes = glb.json.nodes ?? [];
  const byName = new Map(nodes.map((n) => [n.name ?? "", n]));
  const pattern = /^(VEH|ENV)_[A-Za-z0-9]+(_[A-Za-z0-9]+)*$|^BLD_[A-Za-z]+_[A-Za-z]+_[A-Z](_LOD[12])?$|^(COL|SOCKET)_[A-Za-z0-9_]+$/;
  const tri = new Map<string, number>();

  for (const node of nodes) {
    const name = node.name ?? "";
    if (!pattern.test(name)) problems.push(`bad name: ${name || "(unnamed)"}`);
    if (node.scale?.some((s) => Math.abs(s - 1) > 1e-4)) problems.push(`unapplied scale: ${name}`);
    if (node.rotation && Math.abs(Math.abs(node.rotation[3]!) - 1) > 1e-4) problems.push(`unapplied rotation: ${name}`);
    if (node.mesh === undefined) continue;
    const { triangles, flipped, where } = inspect(glb, node.mesh);
    tri.set(name, triangles);
    if (flipped) problems.push(`flipped normals: ${name} (${flipped} triangles, first near ${where})`);
  }

  const materials = (glb.json.materials ?? []).map((m) => m.name ?? "");
  const listed = materials.filter((m) => m !== "MAT_Collision");
  if (listed.length > rules.materials) problems.push(`too many materials: ${listed.length} > ${rules.materials}`);
  for (const name of materials) if (!name.startsWith("MAT_")) problems.push(`bad material name: ${name}`);

  const totals: number[] = [];
  if (rules.base) {
    // Wheels and the worst damage parts count toward the level they are drawn with.
    const extra = [...tri].filter(([n]) => (n.startsWith(`${rules.base}_Wheel`) && !n.endsWith("M")) || n.endsWith("_D0"))
      .reduce((sum, [, t]) => sum + t, 0);
    for (let level = 0; level < 3; level++) {
      const own = tri.get(`${rules.base}_LOD${level}`);
      if (own === undefined) {
        problems.push(`missing LOD${level}`);
        continue;
      }
      totals.push(own + (level === 0 ? extra : 0));
      if (totals.at(-1)! > rules.budget[level]!) {
        problems.push(`LOD${level} over budget: ${totals.at(-1)} > ${rules.budget[level]}`);
      }
    }
  } else {
    for (const [name, triangles] of tri) {
      totals.push(triangles);
      const limit = rules.budget[name.endsWith("_LOD1") ? 1 : name.endsWith("_LOD2") ? 2 : 0]!;
      if (triangles > limit) problems.push(`${name} over budget: ${triangles} > ${limit}`);
    }
  }
  if (rules.collision && !nodes.some((n) => n.name?.startsWith("COL_"))) problems.push("missing collision mesh");

  for (const [suffix, hub] of Object.entries(rules.wheels ?? {})) {
    const node = byName.get(`${rules.base}_${suffix}`);
    if (!node) {
      problems.push(`missing ${suffix}`);
      continue;
    }
    const at = node.translation ?? [0, 0, 0];
    if (hub.some((v, k) => Math.abs(v - at[k]!) > 0.01)) {
      problems.push(`bad wheel pivot: ${suffix} at ${at.map((v) => v.toFixed(3)).join(", ")}`);
    }
  }
  // The nose is -Z: headlights in front, exhaust behind.
  if (rules.base.startsWith("VEH_")) {
    const z = (name: string) => byName.get(name)?.translation?.[2] ?? 0;
    if (!(z("SOCKET_HeadlightL") < 0 && z("SOCKET_Exhaust") > 0)) problems.push("wrong orientation: nose must be -Z");
  }
  return { problems, triangles: totals };
}
