import { connection } from "next/server";
import { DuplicatesWorkspace } from "@/components/duplicates/duplicates-workspace";
import { ConfigError } from "@/components/config-error";
import { getDuplicateGroupCards } from "@/lib/immich/duplicates";
import type { DuplicateCardGroup } from "@/lib/duplicates/discard-plan";
import { loadShellContext } from "@/lib/server/shell-context";

export async function DuplicatesData() {
  await connection();
  const shell = await loadShellContext();

  let initialGroups: DuplicateCardGroup[] = [];
  let loadError: string | null = null;
  try {
    initialGroups = await getDuplicateGroupCards();
  } catch (e) {
    loadError =
      e instanceof Error ? e.message : "Could not load duplicates from Immich.";
  }

  if (loadError) {
    return (
      <ConfigError
        shell={shell}
        message={loadError}
        headerTitle="Duplicates"
        heading="Cannot load duplicates"
      />
    );
  }

  return (
    <DuplicatesWorkspace shell={shell} initialGroups={initialGroups} />
  );
}
