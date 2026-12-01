import { applyScope, loadActiveScope, type StoredScope } from "@/lib/deduction/scope";
import { getSnapshot } from "@/lib/deduction/snapshot";
import type { DeductionSnapshot, ScopeSelection } from "@/lib/deduction/types";

export type DeductionContext = {
  snapshot: DeductionSnapshot;
  scope: StoredScope | null;
  selection: ScopeSelection;
  ignoreScope: boolean;
};

export async function deductionContext(
  options: { refresh?: boolean; ignoreScope?: boolean } = {},
): Promise<DeductionContext> {
  const snapshot = await getSnapshot(Boolean(options.refresh));
  const scope = await loadActiveScope().catch(() => null);
  const ignoreScope = Boolean(options.ignoreScope);
  const selection = ignoreScope
    ? applyScope(snapshot, { title: "all" })
    : applyScope(snapshot, scope?.brief ?? { title: "all" });
  return { snapshot, scope, selection, ignoreScope };
}

export function withIndexedAt<T extends object>(
  ctx: DeductionContext,
  data: T,
): T & { indexedAt: string; scopeTitle: string | null } {
  return {
    ...data,
    indexedAt: ctx.snapshot.indexedAt,
    scopeTitle: ctx.scope?.brief.title ?? null,
  };
}
