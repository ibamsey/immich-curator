import { Suspense } from "react";
import { DuplicatesData } from "./duplicates-data";
import { DuplicatesFallback } from "./duplicates-fallback";

export const instant = true;

/** Sync shell only. `instant` rejects an await above Suspense, including `loadShellContext()`. */
export default function DuplicatesPage() {
  return (
    <Suspense fallback={<DuplicatesFallback />}>
      <DuplicatesData />
    </Suspense>
  );
}
