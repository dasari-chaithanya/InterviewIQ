"use client";

import { Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useCodingAchievements } from "@/services/coding/use-coding";
import { cn } from "@/lib/utils";

export function AchievementsCard() {
  const { data: achievements = [] } = useCodingAchievements();

  return (
    <Card className="h-full">
      <CardHeader><CardTitle>Achievements</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {achievements.map(({ title, description, unlockedAt, progress }) => (
          <div key={title} className="flex items-start gap-3">
            <div className={cn("p-2 rounded-full", unlockedAt ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground")}>
              <Trophy className="size-4" />
            </div>
            <div className="text-sm">
              <p className="font-medium">{title}</p>
              <p className="text-muted-foreground">{description}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {unlockedAt ? `Earned on ${new Date(unlockedAt).toLocaleDateString()}` : `${progress}% done`}
              </p>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
