import { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ResumeAnalysis } from "@/services/resume/resume-analysis.types";

export function AnalysisReport({ analysis }: { analysis: ResumeAnalysis }) {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-3">
        <Section title="Overall">
          <Score value={analysis.overallScore} />
          <p className="text-xs text-muted-foreground">Average of the section scores and the ATS score.</p>
        </Section>
        <Section title="ATS">
          <Score value={analysis.atsScore} />
          <p className="text-xs text-muted-foreground">
            Rule checks: contact details, headings, length and results with numbers.
          </p>
        </Section>
        <Section title="Summary">
          <p className="text-sm leading-relaxed">{analysis.summary}</p>
        </Section>
      </div>

      <Section title="What to change">
        <Points items={analysis.recommendations} empty="Nothing to change." />
      </Section>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="Strengths"><Points items={analysis.strengths} empty="None found." /></Section>
        <Section title="Weaknesses"><Points items={analysis.weaknesses} empty="None found." /></Section>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {analysis.sections.map(({ name, analysis: section }) => (
          <Section key={name} title={name}>
            {section.score === null ? (
              <p className="text-sm text-muted-foreground">Not in this resume, so it does not count in the score.</p>
            ) : (
              <>
                <Score value={section.score} />
                <p className="text-sm leading-relaxed">{section.feedback}</p>
              </>
            )}
          </Section>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Section title="Skills found"><Tags items={analysis.detectedSkills} empty="No technical skills found." /></Section>
        <Section title="Skills to consider adding">
          <Tags items={analysis.missingKeywords} empty="No suggestions." />
          <p className="text-xs text-muted-foreground">Add a skill only if you can talk about it in an interview.</p>
        </Section>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function Score({ value }: { value: number }) {
  return (
    <div className="space-y-2">
      <p className="text-3xl font-bold tabular-nums">
        {value}<span className="text-sm font-normal text-muted-foreground"> / 100</span>
      </p>
      <Progress value={value} className="h-2" />
    </div>
  );
}

function Points({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
      {items.map((item) => <li key={item}>{item}</li>)}
    </ul>
  );
}

function Tags({ items, empty }: { items: string[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => <Badge key={item} variant="secondary">{item}</Badge>)}
    </div>
  );
}
