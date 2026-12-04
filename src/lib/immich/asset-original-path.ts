/** Same-origin proxy for the asset’s original file (Immich `GET /api/assets/{id}/original`). */
export function assetOriginalPath(assetId: string): string {
  return `/api/immich/assets/${assetId}/original`;
}

/** Same proxy with a filename so the response is saved, not shown inline. */
export function originalDownloadPath(assetId: string, fileName: string): string {
  const params = new URLSearchParams();
  if (fileName) params.set("filename", fileName);
  const query = params.toString();
  return query
    ? `${assetOriginalPath(assetId)}?${query}`
    : assetOriginalPath(assetId);
}

/** `Content-Disposition` for a same-origin original download. */
export function attachmentContentDisposition(fileName: string): string {
  const cleaned = fileName.replace(/[\r\n"\\]/g, "_").slice(0, 200);
  return `attachment; filename="${cleaned}"; filename*=UTF-8''${encodeURIComponent(cleaned)}`;
}
