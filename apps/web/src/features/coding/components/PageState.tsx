import { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading() {
  return (
    <div className="space-y-4" role="status" aria-label="Loading">
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function PageMessage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="py-16 px-6 text-center border border-dashed rounded-xl space-y-4">
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="text-sm text-muted-foreground space-y-4">{children}</div>
    </div>
  );
}

export function PageError({ onRetry }: { onRetry: () => void }) {
  return (
    <PageMessage title="This page could not be loaded">
      <p>Check that the API is running, then try again.</p>
      <Button onClick={onRetry}>Retry</Button>
    </PageMessage>
  );
}
