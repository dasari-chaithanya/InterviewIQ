"use client";

import { useCodingAnalytics, useProblems } from "@/services/coding/use-coding";
import { PageError } from "@/features/coding/components/PageState";
import { AchievementsCard } from "@/features/coding/dashboard/components/AchievementsCard";
import { CodingDashboardHeader } from "@/features/coding/dashboard/components/CodingDashboardHeader";
import { CodingKpiCards } from "@/features/coding/dashboard/components/CodingKpiCards";
import { DashboardSkeleton } from "@/features/coding/dashboard/components/DashboardSkeleton";
import { RecentActivityCard } from "@/features/coding/dashboard/components/RecentActivityCard";
import { SolvedProgressCard } from "@/features/coding/dashboard/components/SolvedProgressCard";
import { UnsolvedProblemsCard } from "@/features/coding/dashboard/components/UnsolvedProblemsCard";

export default function CodingDashboardPage() {
  const analytics = useCodingAnalytics();
  const problems = useProblems();

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full space-y-8 pb-16">
      {analytics.isLoading || problems.isLoading ? (
        <DashboardSkeleton />
      ) : !analytics.data || !problems.data ? (
        <PageError onRetry={() => { analytics.refetch(); problems.refetch(); }} />
      ) : (
        <>
          <CodingDashboardHeader />
          <CodingKpiCards analytics={analytics.data} />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <UnsolvedProblemsCard problems={problems.data} />
              <RecentActivityCard />
            </div>
            <div className="space-y-6">
              <SolvedProgressCard title="Topics" groups={analytics.data.byCategory} />
              <AchievementsCard />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
