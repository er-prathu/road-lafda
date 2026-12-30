/**
 * Removes unused data, merges duplicates and Meshopt-compresses geometry. No quantisation: it would add
 * node scales and offsets, which the wheel pivots and the validator rely on being absent.
 */
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { dedup, prune, reorder } from "@gltf-transform/functions";
import { statSync } from "node:fs";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

export async function optimise(from: string, to: string): Promise<number> {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
  const document = await io.read(from);
  // keepLeaves: sockets are empty nodes the game looks up by name.
  await document.transform(dedup(), prune({ keepLeaves: true }), reorder({ encoder: MeshoptEncoder }));
  document.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  await io.write(to, document);
  return statSync(to).size;
}
