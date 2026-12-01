import { Suspense } from "react";
import { ReviewerData } from "./reviewer-data";
import { ReviewerFallback } from "./reviewer-fallback";

type PageProps = {
  searchParams: Promise<{ albumId?: string }>;
};

export const instant = true;

export default function ReviewerPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<ReviewerFallback />}>
      <ReviewerData searchParams={searchParams} />
    </Suspense>
  );
}
