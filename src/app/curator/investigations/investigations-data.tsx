import { connection } from "next/server";
import { ConfigError } from "@/components/config-error";
import { InvestigationsWorkspace } from "@/components/investigations/investigations-workspace";
import { listInvestigations } from "@/lib/deduction/scope";
import { loadShellContext } from "@/lib/server/shell-context";
import type { InvestigationRecord } from "@/lib/deduction/types";

type InvestigationsDataProps = {
  searchParams: Promise<{ id?: string; new?: string }>;
};

export async function InvestigationsData({ searchParams }: InvestigationsDataProps) {
  await connection();
  const shell = await loadShellContext();
  const params = await searchParams;
  const initialId = params.id?.trim() || null;
  const initialNew = params.new === "1" || params.new === "true";

  let investigations: InvestigationRecord[] = [];
  let loadError: string | null = null;

  try {
    investigations = await listInvestigations();
  } catch (e) {
    loadError =
      e instanceof Error ? e.message : "Could not load investigations.";
  }

  if (loadError) {
    return (
      <ConfigError
        shell={shell}
        message={loadError}
        headerTitle="Investigations"
        heading="Cannot load investigations"
      />
    );
  }

  return (
    <InvestigationsWorkspace
      shell={shell}
      initialInvestigations={investigations}
      initialId={initialId}
      initialNew={initialNew}
    />
  );
}
