import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { SolvedCount } from "@/services/coding/coding.types";

export function SolvedProgressCard({ title, groups }: { title: string; groups: SolvedCount[] }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-5">
        {groups.map(({ name, solved, total }) => (
          <div key={name} className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">{name}</span>
              <span className="text-muted-foreground">{solved} of {total} solved</span>
            </div>
            <Progress value={(solved / total) * 100} aria-label={`${name}: ${solved} of ${total} solved`} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
