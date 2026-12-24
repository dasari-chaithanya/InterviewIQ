"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCodingAnalytics } from "@/services/coding/use-coding";
import { PageError, PageLoading, PageMessage } from "@/features/coding/components/PageState";
import { AchievementsCard } from "@/features/coding/dashboard/components/AchievementsCard";
import { CodingKpiCards } from "@/features/coding/dashboard/components/CodingKpiCards";
import { SolvedProgressCard } from "@/features/coding/dashboard/components/SolvedProgressCard";

export default function CodingAnalyticsPage() {
  const { data: analytics, isLoading, refetch } = useCodingAnalytics();

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto w-full space-y-8 pb-20">
      <div className="space-y-1 border-b pb-6">
        <h1 className="text-3xl font-bold tracking-tight">Coding Analytics</h1>
        <p className="text-muted-foreground">Worked out from the solutions you submitted.</p>
      </div>

      {isLoading ? (
        <PageLoading />
      ) : !analytics ? (
        <PageError onRetry={() => refetch()} />
      ) : analytics.totalSubmissions === 0 ? (
        <PageMessage title="Nothing to show yet">
          <p>Your numbers appear here after your first submission.</p>
          <Button asChild><Link href="/coding/problems">Browse problems</Link></Button>
        </PageMessage>
      ) : (
        <>
          <CodingKpiCards analytics={analytics} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <SolvedProgressCard title="By difficulty" groups={analytics.byDifficulty} />
            <SolvedProgressCard title="By topic" groups={analytics.byCategory} />
            <Card>
              <CardHeader><CardTitle>Submissions by day (UTC)</CardTitle></CardHeader>
              <CardContent>
                <CountTable
                  heading="Day"
                  rows={analytics.dailyActivity.slice(-7).reverse().map((day) => [day.date, day.submissions])}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Submissions by language</CardTitle></CardHeader>
              <CardContent>
                <CountTable
                  heading="Language"
                  rows={analytics.languages.map((language) => [language.name, language.submissions])}
                />
              </CardContent>
            </Card>
            <AchievementsCard />
          </div>
        </>
      )}
    </div>
  );
}

function CountTable({ heading, rows }: { heading: string; rows: [string, number][] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow><TableHead>{heading}</TableHead><TableHead className="text-right">Submissions</TableHead></TableRow>
      </TableHeader>
      <TableBody>
        {rows.map(([name, count]) => (
          <TableRow key={name}><TableCell>{name}</TableCell><TableCell className="text-right">{count}</TableCell></TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
