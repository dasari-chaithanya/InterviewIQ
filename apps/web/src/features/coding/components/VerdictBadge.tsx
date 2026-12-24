import { AlertCircle, CheckCircle2, MinusCircle, XCircle } from "lucide-react";
import { Verdict } from "@/services/coding/coding.types";
import { cn } from "@/lib/utils";

export function VerdictBadge({ verdict, className }: { verdict: Verdict; className?: string }) {
  const [Icon, color] =
    verdict === "Accepted"
      ? [CheckCircle2, "text-green-600"]
      : verdict === "Not Run"
        ? [MinusCircle, "text-muted-foreground"]
        : verdict === "Runner Unavailable"
          ? [AlertCircle, "text-orange-600"]
          : [XCircle, "text-red-600"];

  return (
    <span className={cn("inline-flex items-center gap-1.5 font-semibold", color, className)}>
      <Icon className="size-4 shrink-0" />
      {verdict}
    </span>
  );
}
