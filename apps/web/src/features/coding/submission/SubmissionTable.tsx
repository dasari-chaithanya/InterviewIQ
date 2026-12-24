import Link from "next/link";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { SubmissionSummary } from "@/services/coding/coding.types";
import { VerdictBadge } from "../components/VerdictBadge";

export function SubmissionTable({ submissions }: { submissions: SubmissionSummary[] }) {
  return (
    <div className="rounded-md border bg-card overflow-x-auto">
      <Table>
        <TableHeader className="bg-muted/30">
          <TableRow>
            <TableHead>Problem</TableHead>
            <TableHead>Result</TableHead>
            <TableHead>Tests</TableHead>
            <TableHead>Language</TableHead>
            <TableHead>Runtime</TableHead>
            <TableHead>Submitted</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {submissions.map((submission) => (
            <TableRow key={submission.id}>
              <TableCell className="font-medium">
                <Link href={`/coding/report/${submission.id}`} className="hover:text-primary hover:underline">
                  {submission.problemTitle}
                </Link>
              </TableCell>
              <TableCell><VerdictBadge verdict={submission.verdict} className="text-sm" /></TableCell>
              <TableCell>{submission.totalTests > 0 ? `${submission.passedTests} / ${submission.totalTests}` : "-"}</TableCell>
              <TableCell>{submission.language}</TableCell>
              <TableCell>{submission.totalTests > 0 ? `${submission.executionTimeMs} ms` : "-"}</TableCell>
              <TableCell className="text-muted-foreground whitespace-nowrap">
                {new Date(submission.submittedAt).toLocaleString()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
