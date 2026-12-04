import { getCuratorEnv } from "@/lib/config/env";
import { attachmentContentDisposition } from "@/lib/immich/asset-original-path";
import { immichFetch } from "@/lib/immich/client";

type Params = { params: Promise<{ assetId: string }> };

function originalHeaders(request: Request, contentType: string): Headers {
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "private, max-age=3600",
  });
  const filename = new URL(request.url).searchParams.get("filename")?.trim();
  if (filename) {
    headers.set("Content-Disposition", attachmentContentDisposition(filename));
  }
  return headers;
}

async function originalFromImmich(assetId: string, method: "GET" | "HEAD") {
  return immichFetch(`/api/assets/${assetId}/original`, { method });
}

export async function HEAD(request: Request, { params }: Params) {
  try {
    const { assetId } = await params;
    const res = await originalFromImmich(assetId, "HEAD");
    if (!res.ok) {
      return new Response(null, { status: res.status });
    }
    const contentType = res.headers.get("content-type") ?? "application/octet-stream";
    return new Response(null, {
      status: res.status,
      headers: originalHeaders(request, contentType),
    });
  } catch {
    getCuratorEnv();
    return new Response(null, { status: 503 });
  }
}

export async function GET(request: Request, { params }: Params) {
  try {
    const { assetId } = await params;
    const res = await originalFromImmich(assetId, "GET");
    if (!res.ok) {
      return new Response(null, { status: res.status });
    }
    const contentType = res.headers.get("content-type") ?? "application/octet-stream";
    return new Response(res.body, {
      headers: originalHeaders(request, contentType),
    });
  } catch {
    getCuratorEnv();
    return new Response(null, { status: 503 });
  }
}
