import "server-only";
import { immichFetchTarget } from "@/lib/immich/client";
import { deductionContext } from "@/lib/deduction/context";

type View = "whole" | "annotated" | "face" | "faces-sheet" | "region";

let sharpLock: Promise<void> = Promise.resolve();

export async function getAssetImage(input: {
  assetId?: string;
  documentId?: string;
  view?: View;
  faceId?: string;
  region?: { x: number; y: number; width: number; height: number };
  marginPercent?: number;
  maxEdgePx?: number;
}): Promise<{
  image: { type: "image"; data: string; mimeType: "image/jpeg" };
  legend: string;
}> {
  if (input.documentId) {
    throw new Error("Document pages are not available until letter tools are implemented");
  }
  if (!input.assetId) throw new Error("Provide assetId");
  const maxEdge = Math.min(input.maxEdgePx ?? 1024, 2048);
  const view = input.view ?? "whole";
  const ctx = await deductionContext();
  const asset = ctx.snapshot.assets.get(input.assetId);
  const buffer = await fetchPreview(input.assetId);

  const run = async () => {
    const sharp = (await import("sharp")).default;
    const oriented = await sharp(buffer).rotate().toBuffer({ resolveWithObject: true });
    let image = sharp(oriented.data);
    const width = oriented.info.width || 1;
    const height = oriented.info.height || 1;
    const faces = (asset?.faceIds ?? [])
      .map((id) => ctx.snapshot.faces.get(id))
      .filter(Boolean)
      .sort((a, b) => (a!.box.x1 ?? 0) - (b!.box.x1 ?? 0));

    if (view === "face" && input.faceId) {
      const face = ctx.snapshot.faces.get(input.faceId);
      if (!face) throw new Error("Unknown face");
      const margin = (input.marginPercent ?? 40) / 100;
      const box = pixelBox(face.box, face.imageWidth, face.imageHeight, width, height);
      const padX = box.w * margin;
      const padY = box.h * margin;
      const left = Math.max(0, Math.round(box.x - padX));
      const top = Math.max(0, Math.round(box.y - padY));
      const cropW = Math.min(width - left, Math.round(box.w + padX * 2));
      const cropH = Math.min(height - top, Math.round(box.h + padY * 2));
      image = image.extract({ left, top, width: Math.max(1, cropW), height: Math.max(1, cropH) });
    } else if (view === "region" && input.region) {
      const left = Math.max(0, Math.round(input.region.x * width));
      const top = Math.max(0, Math.round(input.region.y * height));
      const cropW = Math.min(width - left, Math.round(input.region.width * width));
      const cropH = Math.min(height - top, Math.round(input.region.height * height));
      image = image.extract({ left, top, width: Math.max(1, cropW), height: Math.max(1, cropH) });
    } else if (view === "annotated" && faces.length) {
      const svg = annotatedSvg(faces, width, height);
      const overlay = await sharp(Buffer.from(svg))
        .resize(width, height, { fit: "fill" })
        .png()
        .toBuffer();
      image = image.composite([{ input: overlay, top: 0, left: 0 }]);
    } else if (view === "faces-sheet" && faces.length) {
      const tiles = [];
      for (const [index, face] of faces.entries()) {
        const box = pixelBox(face!.box, face!.imageWidth, face!.imageHeight, width, height);
        const tile = await sharp(oriented.data)
          .extract({
            left: Math.max(0, box.x),
            top: Math.max(0, box.y),
            width: Math.max(1, box.w),
            height: Math.max(1, box.h),
          })
          .resize(160, 160, { fit: "cover" })
          .jpeg()
          .toBuffer();
        tiles.push({ tile, index });
      }
      const cols = Math.min(4, tiles.length);
      const rows = Math.ceil(tiles.length / cols);
      const sheet = sharp({
        create: {
          width: cols * 170,
          height: rows * 190,
          channels: 3,
          background: "#111111",
        },
      });
      const composites = tiles.map((item, i) => ({
        input: item.tile,
        left: (i % cols) * 170 + 5,
        top: Math.floor(i / cols) * 190 + 5,
      }));
      image = sheet.composite(composites);
    }

    const composed = await image.toBuffer();
    const jpeg = await sharp(composed)
      .resize({ width: maxEdge, height: maxEdge, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 80 })
      .toBuffer();
    const legend = faces
      .map((face, index) => `${index + 1}. ${face!.faceId} ${face!.personName ?? "(unnamed)"}`)
      .join("\n");
    return {
      image: {
        type: "image" as const,
        data: jpeg.toString("base64"),
        mimeType: "image/jpeg" as const,
      },
      legend: legend || `view=${view} asset=${input.assetId}`,
    };
  };

  const queued = sharpLock.then(run, run);
  sharpLock = queued.then(
    () => undefined,
    () => undefined,
  );
  return queued;
}

function pixelBox(
  box: { x1: number; y1: number; x2: number; y2: number },
  srcW: number,
  srcH: number,
  destW: number,
  destH: number,
): { x: number; y: number; w: number; h: number } {
  const scaleX = destW / (srcW || destW);
  const scaleY = destH / (srcH || destH);
  const x = Math.round(Math.min(box.x1, box.x2) * scaleX);
  const y = Math.round(Math.min(box.y1, box.y2) * scaleY);
  const w = Math.round(Math.abs(box.x2 - box.x1) * scaleX);
  const h = Math.round(Math.abs(box.y2 - box.y1) * scaleY);
  return { x, y, w, h };
}

function annotatedSvg(
  faces: Array<{ box: { x1: number; y1: number; x2: number; y2: number }; imageWidth: number; imageHeight: number } | undefined>,
  width: number,
  height: number,
): string {
  const rects = faces
    .map((face, index) => {
      if (!face) return "";
      const box = pixelBox(face.box, face.imageWidth, face.imageHeight, width, height);
      return `<rect x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" fill="none" stroke="lime" stroke-width="3"/><text x="${box.x + 4}" y="${box.y + 18}" fill="lime" font-size="18">${index + 1}</text>`;
    })
    .join("");
  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
}

async function fetchPreview(assetId: string): Promise<Buffer> {
  const res = await immichFetchTarget(`/api/assets/${assetId}/thumbnail?size=preview`);
  if (!res.ok) {
    throw new Error(`Could not load thumbnail (${res.status})`);
  }
  return Buffer.from(await res.arrayBuffer());
}
