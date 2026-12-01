import { Suspense } from "react";
import { InvestigationsData } from "./investigations-data";
import { InvestigationsFallback } from "./investigations-fallback";

type PageProps = {
  searchParams: Promise<{ id?: string; new?: string }>;
};

export const instant = true;

/** Sync shell only: with `searchParams` + `instant`, do not await above Suspense. */
export default function InvestigationsPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<InvestigationsFallback />}>
      <InvestigationsData searchParams={searchParams} />
    </Suspense>
  );
}
