import { cn } from "@/lib/utils";

type ReviewerShellProps = {
  connectionOk: boolean;
  children: React.ReactNode;
};

export function ReviewerShell({ connectionOk, children }: ReviewerShellProps) {
  return (
    <div className="flex h-dvh min-h-0 w-full flex-col bg-background text-foreground">
      <header className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <p className="text-sm font-semibold tracking-wide">Reviewer</p>
        <p
          className={cn(
            "text-xs",
            connectionOk ? "text-muted-foreground" : "text-destructive",
          )}
        >
          {connectionOk ? "Connected" : "Immich unreachable"}
        </p>
      </header>
      <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">{children}</main>
    </div>
  );
}
