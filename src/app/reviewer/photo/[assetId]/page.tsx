import { Suspense } from "react";
import { PhotoData } from "./photo-data";
import { PhotoFallback } from "./photo-fallback";

type PageProps = {
  params: Promise<{ assetId: string }>;
  searchParams: Promise<{ albumId?: string }>;
};

export const instant = true;

export default function ReviewerPhotoPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<PhotoFallback />}>
      <PhotoData params={params} searchParams={searchParams} />
    </Suspense>
  );
}
