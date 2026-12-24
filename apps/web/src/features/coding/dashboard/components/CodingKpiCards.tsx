import { CheckCircle2, Send, Target, Terminal } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { CodingAnalytics } from "@/services/coding/coding.types";

export function CodingKpiCards({ analytics }: { analytics: CodingAnalytics }) {
  const mostUsed = [...analytics.languages].sort((a, b) => b.submissions - a.submissions)[0];
  const kpis = [
    { label: "Problems solved", value: `${analytics.problemsSolved} / ${analytics.totalProblems}`, icon: CheckCircle2, color: "text-green-500 bg-green-500/10" },
    { label: "Submissions", value: analytics.totalSubmissions, icon: Send, color: "text-orange-500 bg-orange-500/10" },
    { label: "Acceptance rate", value: analytics.acceptanceRate === null ? "-" : `${analytics.acceptanceRate}%`, icon: Target, color: "text-blue-500 bg-blue-500/10" },
    { label: "Most used language", value: mostUsed?.name ?? "-", icon: Terminal, color: "text-yellow-500 bg-yellow-500/10" },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {kpis.map(({ label, value, icon: Icon, color }) => (
        <Card key={label}>
          <CardContent className="p-4 flex flex-col justify-between h-full gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">{label}</span>
              <div className={`p-1.5 rounded-md ${color}`}><Icon className="size-4" /></div>
            </div>
            <div className="text-2xl font-bold">{value}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
