import Link from "next/link";
import { ArrowRight, BarChart3, Code2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function CodingDashboardHeader() {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 py-6 border-b">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-primary/10 rounded-lg"><Code2 className="size-6 text-primary" /></div>
          <h1 className="text-3xl font-bold tracking-tight">Coding Practice</h1>
        </div>
        <p className="text-muted-foreground text-sm">Write JavaScript or Python and check it against real test cases.</p>
      </div>
      <div className="flex items-center gap-3">
        <Button variant="outline" asChild>
          <Link href="/coding/analytics"><BarChart3 className="mr-2 size-4" /> Analytics</Link>
        </Button>
        <Button asChild>
          <Link href="/coding/problems">Browse Problems <ArrowRight className="ml-2 size-4" /></Link>
        </Button>
      </div>
    </div>
  );
}
