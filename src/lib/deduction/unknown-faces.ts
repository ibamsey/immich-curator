import type { DeductionSnapshot, IndexedFace } from "@/lib/deduction/types";

export function unknownFaceValue(snapshot: DeductionSnapshot, face: IndexedFace): number {
  const asset = snapshot.assets.get(face.assetId);
  let value = 1;
  if (asset) {
    value += Math.min(asset.faceIds.length, 8) * 0.2;
    if (asset.description) value += 2;
    const companions = asset.faceIds
      .map((id) => snapshot.faces.get(id))
      .filter((other) => other?.personName);
    value += companions.length;
  }
  if (face.widthPx >= 80) value += 1;
  if (face.unnamedCluster) value += 2;
  return value;
}
