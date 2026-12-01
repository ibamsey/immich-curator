import { AppShellRouteFallback } from "@/components/shell/app-shell-route-fallback";

export function InvestigationsFallback() {
  return (
    <AppShellRouteFallback
      headerTitle="Investigations"
      loadingMessage="Loading investigations…"
    />
  );
}
