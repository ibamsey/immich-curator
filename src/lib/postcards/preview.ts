import { immichFetchTarget } from "@/lib/immich/client";

export async function previewDataUrl(assetId: string): Promise<string> {
  const res = await immichFetchTarget(
    `/api/assets/${assetId}/thumbnail?size=preview`,
  );
  if (!res.ok) {
    throw new Error(`Preview download failed for ${assetId} (${res.status})`);
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  const mime = res.headers.get("content-type")?.split(";")[0] || "image/jpeg";
  return `data:${mime};base64,${bytes.toString("base64")}`;
}
