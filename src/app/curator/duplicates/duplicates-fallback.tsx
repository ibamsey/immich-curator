import { AppShellRouteFallback } from "@/components/shell/app-shell-route-fallback";

export function DuplicatesFallback() {
  return (
    <AppShellRouteFallback
      headerTitle="Duplicates"
      loadingMessage="Loading duplicates…"
    />
  );
}
